import mongoose from 'mongoose';
import Ticket from '../models/Ticket.js';
import Counter from '../models/Counter.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { calculatePriority } from '../services/priorityService.js';
import { calculateSlaDeadline } from '../services/slaService.js';
import { assignLeastLoadedTechnician } from '../services/assignmentService.js';
import { createNotification } from '../services/notificationService.js';
import { recordAudit } from '../services/auditService.js';
import { getConfiguredSlaHours } from '../services/slaPolicyService.js';

async function auditTicket(req, ticket, action, details, extra = {}) {
  await recordAudit({
    actor: req.user,
    actorRole: req.user.role,
    action,
    resourceType: 'Ticket',
    resourceId: ticket._id,
    details,
    ...extra,
  });
}

const allowedTransitions = {
  Open: ['Assigned', 'In Progress', 'On Hold'],
  Assigned: ['In Progress', 'Open', 'On Hold'],
  'In Progress': ['Resolved', 'On Hold'],
  'On Hold': ['In Progress', 'Resolved'],
  Resolved: ['Closed', 'Reopened'],
  Closed: ['Reopened'],
  Reopened: ['Assigned', 'In Progress', 'On Hold'],
};
const priorities = ['Critical', 'High', 'Medium', 'Low'];

function recordActivity(ticket, {
  action,
  details,
  user,
  previousStatus = ticket.status,
  newStatus = ticket.status,
  reason = '',
  createdAt = new Date(),
}) {
  ticket.activityHistory.push({
    action,
    details,
    performedBy: user._id,
    performedByRole: user.role,
    previousStatus,
    newStatus,
    reason,
    createdAt,
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function nextTicketId() {
  const counter = await Counter.findOneAndUpdate(
    { name: 'ticket' },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  return `SP-${String(counter.sequence).padStart(4, '0')}`;
}

export async function createTicket(req, res, next) {
  try {
    const { title, description, category, impact, urgency } = req.body;
    if (!title || !description || !category || !impact || !urgency) {
      throw new AppError('Title, description, category, impact and urgency are required', 400, 'VALIDATION_ERROR');
    }

    let owner = req.user;
    if (req.user.role === 'Admin') {
      if (!mongoose.isValidObjectId(req.body.employeeId)) {
        throw new AppError('Select an employee for this ticket', 400, 'VALIDATION_ERROR');
      }
      owner = await User.findOne({
        _id: req.body.employeeId,
        role: 'Employee',
        active: true,
        $or: [{ status: 'Approved' }, { status: { $exists: false } }],
      });
      if (!owner) throw new AppError('An approved employee account is required', 404, 'EMPLOYEE_NOT_FOUND');
    }

    const priority = calculatePriority(impact, urgency);
    const now = new Date();
    const ticketId = await nextTicketId();
    const slaHours = await getConfiguredSlaHours();
    const technician = await assignLeastLoadedTechnician(category);
    const activity = [{
      action: 'created',
      details: `Ticket created with ${priority} priority`,
      performedBy: req.user._id,
      performedByRole: req.user.role,
      previousStatus: null,
      newStatus: technician ? 'Assigned' : 'Open',
      createdAt: now,
    }];

    if (technician) {
      activity.push({
        action: 'assigned',
        details: `Automatically assigned to ${technician.name}`,
        performedBy: req.user._id,
        performedByRole: req.user.role,
        previousStatus: 'Open',
        newStatus: 'Assigned',
        createdAt: now,
      });
    }

    const ticket = await Ticket.create({
      ticketId,
      title,
      description,
      category,
      impact,
      urgency,
      priority,
      status: technician ? 'Assigned' : 'Open',
      createdBy: owner._id,
      assignedTechnician: technician?._id || null,
      slaDeadline: calculateSlaDeadline(priority, now, slaHours),
      activityHistory: activity,
    });
    await auditTicket(req, ticket, 'ticket_created', `Created ticket for ${owner.email}`, {
      newStatus: ticket.status,
    });

    await createNotification({
      recipient: owner._id,
      ticket: ticket._id,
      ticketId: ticket.ticketId,
      type: 'ticket_created',
      message: `Your ticket ${ticket.ticketId} was created.`,
      dedupeKey: `ticket-created:${ticket._id}:${owner._id}`,
    });
    if (technician) {
      await createNotification({
        recipient: technician._id,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: 'ticket_assigned',
        message: `${ticket.ticketId} was assigned to you.`,
        dedupeKey: `ticket-assigned:${ticket._id}:${technician._id}`,
      });
      await createNotification({
        recipient: owner._id,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: 'ticket_assigned',
        message: `${ticket.ticketId} was assigned to ${technician.name}.`,
        dedupeKey: `ticket-assigned-employee:${ticket._id}:${owner._id}`,
      });
    }

    await ticket.populate([
      { path: 'createdBy', select: 'name email department' },
      { path: 'assignedTechnician', select: 'name email specializations active' },
    ]);

    res.status(201).json({
      success: true,
      data: {
        ticket,
        assignmentMessage: technician
          ? `Automatically assigned to ${technician.name}`
          : 'No suitable active technician is available. An administrator can assign this ticket manually.',
      },
    });
  } catch (error) {
    if (error.message?.includes('Impact and urgency')) {
      next(new AppError(error.message, 400, 'VALIDATION_ERROR'));
      return;
    }
    next(error);
  }
}

function ticketScope(req) {
  if (req.user.role === 'Employee') return { createdBy: req.user._id };
  if (req.user.role === 'Technician') return { assignedTechnician: req.user._id };
  return {};
}

export async function listTickets(req, res, next) {
  try {
    const {
      search, status, priority, category, page = '1', limit = '20', sort = '-createdAt', archived,
    } = req.query;
    const filter = ticketScope(req);
    if (req.user.role !== 'Admin' || archived !== 'true') filter.archivedAt = null;
    else filter.archivedAt = { $ne: null };

    if (search) {
      const safeSearch = escapeRegex(String(search).slice(0, 100));
      filter.$or = [
        { ticketId: { $regex: safeSearch, $options: 'i' } },
        { title: { $regex: safeSearch, $options: 'i' } },
      ];
    }
    for (const [key, value] of Object.entries({ status, priority, category })) {
      if (value) filter[key] = String(value);
    }

    const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
    const allowedSort = new Set(['createdAt', '-createdAt', 'slaDeadline', '-slaDeadline', 'priority', '-priority']);
    const sortOption = allowedSort.has(sort) ? sort : '-createdAt';

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('createdBy', 'name email department')
        .populate('assignedTechnician', 'name email specializations active')
        .sort(sortOption)
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize),
      Ticket.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: { tickets, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } },
    });
  } catch (error) {
    next(error);
  }
}

async function findAccessibleTicket(req) {
  const filter = { _id: req.params.id, ...ticketScope(req) };
  if (req.user.role !== 'Admin') filter.archivedAt = null;
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError('Invalid ticket ID', 400, 'INVALID_ID');
  }
  const ticket = await Ticket.findOne(filter)
    .populate('createdBy', 'name email department')
    .populate('assignedTechnician', 'name email specializations active')
    .populate('comments.author', 'name email role')
    .populate('activityHistory.performedBy', 'name role')
    .populate('resolutionReport.technician', 'name email');
  if (!ticket) throw new AppError('Ticket not found or access denied', 404, 'TICKET_NOT_FOUND');
  return ticket;
}

export async function getTicket(req, res, next) {
  try {
    const ticket = await findAccessibleTicket(req);
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const {
      status, resolutionReport, reopenReason,
    } = req.body;
    const ticket = await findAccessibleTicket(req);

    if (req.user.role === 'Employee' && !['Closed', 'Reopened'].includes(status)) {
      throw new AppError('Employees can only close resolved tickets or reopen a ticket', 403, 'FORBIDDEN');
    }
    if (req.user.role === 'Technician' && ['Closed', 'Reopened'].includes(status)) {
      throw new AppError('Technicians cannot close or reopen tickets', 403, 'FORBIDDEN');
    }
    if (!allowedTransitions[ticket.status]?.includes(status)) {
      throw new AppError(`Cannot change status from ${ticket.status} to ${status}`, 409, 'INVALID_STATUS_TRANSITION');
    }
    if (req.user.role === 'Technician' && (!ticket.assignedTechnician || !ticket.assignedTechnician._id.equals(req.user._id))) {
      throw new AppError('This ticket is not assigned to you', 403, 'FORBIDDEN');
    }

    if (status === 'Resolved') {
      if (req.user.role !== 'Technician') {
        throw new AppError('Only the assigned technician can submit the resolution report', 403, 'FORBIDDEN');
      }
      const requiredReportFields = [
        'problemIdentified',
        'rootCause',
        'troubleshootingSteps',
        'solutionImplemented',
        'preventionRecommendations',
      ];
      if (!resolutionReport || requiredReportFields.some((field) => (
        typeof resolutionReport[field] !== 'string' || !resolutionReport[field].trim()
      ))) {
        throw new AppError('Complete the problem, root cause, troubleshooting, solution, and prevention report before resolving', 400, 'RESOLUTION_REPORT_REQUIRED');
      }
      const resolvedAt = new Date();
      ticket.resolutionReport = {
        ...Object.fromEntries(requiredReportFields.map((field) => [field, resolutionReport[field].trim()])),
        additionalNotes: String(resolutionReport.additionalNotes || '').trim(),
        technician: req.user._id,
        resolvedAt,
      };
      ticket.resolutionNotes = ticket.resolutionReport.solutionImplemented;
      ticket.resolvedAt = resolvedAt;
    }
    if (status === 'Reopened') {
      if (!String(reopenReason || '').trim()) {
        throw new AppError('A reason is required to reopen a ticket', 400, 'VALIDATION_ERROR');
      }
      ticket.reopenReason = reopenReason.trim();
    }
    if (status === 'Closed' && ticket.issueResolved === false) {
      throw new AppError('This issue was reported as unresolved. Reopen the ticket instead of closing it.', 409, 'ISSUE_NOT_RESOLVED');
    }

    const previousStatus = ticket.status;
    ticket.status = status;
    recordActivity(ticket, {
      action: status === 'Resolved' ? 'resolved' : status === 'Reopened' ? 'reopened' : 'status_changed',
      details: status === 'Reopened' ? `${previousStatus} changed to Reopened` : `${previousStatus} changed to ${status}`,
      user: req.user,
      previousStatus,
      newStatus: status,
      reason: status === 'Reopened' ? ticket.reopenReason : '',
      createdAt: new Date(),
    });
    await ticket.save();
    await auditTicket(req, ticket, status === 'Resolved' ? 'ticket_resolved' : 'ticket_status_changed', `${previousStatus} changed to ${status}`, {
      previousStatus,
      newStatus: status,
      reason: status === 'Reopened' ? ticket.reopenReason : '',
    });
    const statusRecipient = req.user.role === 'Employee'
      ? ticket.assignedTechnician?._id || ticket.assignedTechnician
      : ticket.createdBy?._id || ticket.createdBy;
    if (statusRecipient && statusRecipient.toString() !== req.user._id.toString()) {
      await createNotification({
        recipient: statusRecipient,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: status === 'Resolved' ? 'ticket_resolved' : status === 'Reopened' ? 'ticket_reopened' : 'status_changed',
        message: `${ticket.ticketId} status changed to ${status}.`,
        dedupeKey: `ticket-status:${ticket._id}:${ticket.activityHistory.length}:${statusRecipient}`,
      });
    }

    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function revokeTicket(req, res, next) {
  try {
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 1000) {
      throw new AppError('Provide a revocation reason between 3 and 1000 characters', 400, 'VALIDATION_ERROR');
    }
    const ticket = await findAccessibleTicket(req);
    if (ticket.status === 'Revoked' || ['Resolved', 'Closed'].includes(ticket.status)) {
      throw new AppError('Resolved, closed, or already revoked tickets cannot be revoked', 409, 'INVALID_TICKET_STATE');
    }
    if (req.user.role === 'Employee' && !['Open', 'Assigned'].includes(ticket.status)) {
      throw new AppError('Employees can revoke tickets only before work starts; contact an administrator', 403, 'ADMIN_INTERVENTION_REQUIRED');
    }

    const previousStatus = ticket.status;
    ticket.status = 'Revoked';
    ticket.revokedAt = new Date();
    ticket.revokedBy = req.user._id;
    ticket.revocationReason = reason;
    recordActivity(ticket, {
      action: 'revoked',
      details: `${previousStatus} changed to Revoked`,
      user: req.user,
      previousStatus,
      newStatus: 'Revoked',
      reason,
      createdAt: ticket.revokedAt,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_revoked', 'Ticket revoked', {
      previousStatus,
      newStatus: 'Revoked',
      reason,
    });

    const recipient = req.user.role === 'Employee'
      ? ticket.assignedTechnician?._id || ticket.assignedTechnician
      : ticket.createdBy?._id || ticket.createdBy;
    if (recipient && recipient.toString() !== req.user._id.toString()) {
      await createNotification({
        recipient,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: 'ticket_revoked',
        message: `${ticket.ticketId} was revoked.`,
        dedupeKey: `ticket-revoked:${ticket._id}:${ticket.revokedAt.getTime()}:${recipient}`,
      });
    }
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function archiveTicket(req, res, next) {
  try {
    const ticket = await findAccessibleTicket(req);
    if (ticket.archivedAt) throw new AppError('Ticket is already archived', 409, 'ALREADY_ARCHIVED');
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';
    ticket.archivedAt = new Date();
    ticket.archivedBy = req.user._id;
    ticket.archiveReason = reason.slice(0, 1000);
    recordActivity(ticket, {
      action: 'archived',
      details: 'Ticket archived',
      user: req.user,
      reason: ticket.archiveReason,
      createdAt: ticket.archivedAt,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_archived', 'Ticket archived', { reason: ticket.archiveReason });
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function restoreTicket(req, res, next) {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
    if (!ticket.archivedAt) throw new AppError('Ticket is not archived', 409, 'NOT_ARCHIVED');
    ticket.archivedAt = null;
    ticket.archivedBy = null;
    ticket.archiveReason = '';
    recordActivity(ticket, {
      action: 'restored',
      details: 'Ticket restored from archive',
      user: req.user,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_restored', 'Ticket restored from archive');
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function updatePriority(req, res, next) {
  try {
    const { priority } = req.body;
    if (!priorities.includes(priority)) {
      throw new AppError('Select a valid ticket priority', 400, 'VALIDATION_ERROR');
    }
    const ticket = await findAccessibleTicket(req);
    const previousPriority = ticket.priority;
    ticket.priority = priority;
    ticket.slaDeadline = calculateSlaDeadline(priority, new Date(), await getConfiguredSlaHours());
    recordActivity(ticket, {
      action: 'priority_changed',
      details: `Priority changed from ${previousPriority} to ${priority}`,
      user: req.user,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_priority_changed', `Priority changed from ${previousPriority} to ${priority}`);
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function updateTicket(req, res, next) {
  try {
    const ticket = await findAccessibleTicket(req);
    const allowed = ['title', 'description', 'category', 'impact', 'urgency'];
    const updates = Object.fromEntries(allowed
      .filter((field) => req.body[field] !== undefined)
      .map((field) => [field, req.body[field]]));
    if (Object.keys(updates).length === 0) {
      throw new AppError('Provide at least one supported ticket field', 400, 'VALIDATION_ERROR');
    }

    const previousStatus = ticket.status;
    Object.assign(ticket, updates);
    if (updates.impact !== undefined || updates.urgency !== undefined) {
      ticket.priority = calculatePriority(ticket.impact, ticket.urgency);
      ticket.slaDeadline = calculateSlaDeadline(ticket.priority, new Date(), await getConfiguredSlaHours());
    }
    recordActivity(ticket, {
      action: 'ticket_updated',
      details: `Ticket details updated by ${req.user.name}`,
      user: req.user,
      previousStatus,
      newStatus: ticket.status,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_updated', 'Ticket details updated');
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    if (error.message?.includes('Impact and urgency')) {
      next(new AppError(error.message, 400, 'VALIDATION_ERROR'));
      return;
    }
    next(error);
  }
}

export async function listFeedback(req, res, next) {
  try {
    const filter = {
      ...ticketScope(req),
      feedbackRating: { $ne: null },
      archivedAt: null,
    };
    const feedback = await Ticket.find(filter)
      .sort({ feedbackSubmittedAt: -1 })
      .populate('createdBy', 'name department')
      .populate('assignedTechnician', 'name email');
    res.status(200).json({ success: true, data: feedback });
  } catch (error) {
    next(error);
  }
}

export async function listTicketHistory(req, res, next) {
  try {
    const filter = {
      ...ticketScope(req),
      status: { $in: ['Resolved', 'Closed', 'Revoked'] },
      archivedAt: null,
    };
    const tickets = await Ticket.find(filter)
      .sort({ updatedAt: -1 })
      .populate('createdBy', 'name department')
      .populate('assignedTechnician', 'name');
    res.status(200).json({ success: true, data: tickets });
  } catch (error) {
    next(error);
  }
}

export async function getTicketHistory(req, res, next) {
  try {
    const ticket = await findAccessibleTicket(req);
    res.status(200).json({ success: true, data: ticket.activityHistory || [] });
  } catch (error) {
    next(error);
  }
}

export async function assignTicket(req, res, next) {
  try {
    const { technicianId } = req.body;
    if (!mongoose.isValidObjectId(technicianId)) {
      throw new AppError('A valid technician ID is required', 400, 'INVALID_ID');
    }
    const ticket = await findAccessibleTicket(req);
    if (['Resolved', 'Closed', 'Revoked'].includes(ticket.status)) {
      throw new AppError('Terminal tickets cannot be assigned or reassigned', 409, 'INVALID_TICKET_STATE');
    }
    const technician = await User.findOne({
      _id: technicianId,
      role: 'Technician',
      active: true,
      $or: [{ status: 'Approved' }, { status: { $exists: false } }],
    });
    if (!technician) throw new AppError('Approved active technician not found', 404, 'TECHNICIAN_NOT_FOUND');

    const previous = ticket.assignedTechnician?.toString();
    const previousStatus = ticket.status;
    ticket.assignedTechnician = technician._id;
    ticket.status = 'Assigned';
    recordActivity(ticket, {
      action: previous ? 'reassigned' : 'assigned',
      details: previous ? `Reassigned to ${technician.name}` : `Assigned to ${technician.name}`,
      user: req.user,
      previousStatus,
      newStatus: 'Assigned',
    });
    await ticket.save();
    await auditTicket(req, ticket, previous ? 'ticket_reassigned' : 'ticket_assigned', `Assigned to ${technician.name}`);
    const assignedTechnician = technician._id;
    const creator = ticket.createdBy?._id || ticket.createdBy;
    await Promise.all([
      ...(creator && creator.toString() !== req.user._id.toString() ? [createNotification({
        recipient: creator,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: 'ticket_assigned',
        message: `${ticket.ticketId} was assigned to ${technician.name}.`,
        dedupeKey: `ticket-reassigned:${ticket._id}:${ticket.activityHistory.length}:${creator}`,
      })] : []),
      createNotification({
        recipient: assignedTechnician,
        ticket: ticket._id,
        ticketId: ticket.ticketId,
        type: 'ticket_assigned',
        message: `${ticket.ticketId} was assigned to you.`,
        dedupeKey: `ticket-assigned:${ticket._id}:${ticket.activityHistory.length}:${assignedTechnician}`,
      }),
    ]);
    await ticket.populate('assignedTechnician', 'name email specializations active');

    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function addComment(req, res, next) {
  try {
    const { message } = req.body;
    if (!message || !String(message).trim()) {
      throw new AppError('Comment message is required', 400, 'VALIDATION_ERROR');
    }
    const ticket = await findAccessibleTicket(req);
    ticket.comments.push({ author: req.user._id, message: String(message).trim() });
    recordActivity(ticket, {
      action: 'comment_added',
      details: `${req.user.name} added a comment`,
      user: req.user,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_comment_added', 'Ticket conversation updated');
    const commentRecipients = [
      ticket.createdBy?._id || ticket.createdBy,
      ticket.assignedTechnician?._id || ticket.assignedTechnician,
    ].filter((recipient, index, recipients) => (
      recipient
      && recipient.toString() !== req.user._id.toString()
      && recipients.findIndex((candidate) => candidate?.toString() === recipient.toString()) === index
    ));
    await Promise.all(commentRecipients.map((recipient) => createNotification({
      recipient,
      ticket: ticket._id,
      ticketId: ticket.ticketId,
      type: 'new_message',
      message: `A new message was added to ${ticket.ticketId}.`,
      dedupeKey: `ticket-comment:${ticket._id}:${ticket.comments.length}:${recipient}`,
    })));
    await ticket.populate('comments.author', 'name email role');

    res.status(201).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}

export async function submitFeedback(req, res, next) {
  try {
    const rating = Number(req.body.rating);
    const responseTimeRating = Number(req.body.responseTimeRating);
    const technicalKnowledgeRating = Number(req.body.technicalKnowledgeRating);
    const communicationRating = Number(req.body.communicationRating);
    const solutionQualityRating = Number(req.body.solutionQualityRating);
    const comment = String(req.body.comment || '').trim();
    const ratings = [
      rating,
      responseTimeRating,
      technicalKnowledgeRating,
      communicationRating,
      solutionQualityRating,
    ];
    if (
      ratings.some((value) => !Number.isInteger(value) || value < 1 || value > 5)
      || typeof req.body.issueResolved !== 'boolean'
    ) {
      throw new AppError('All ratings must be integers from 1 to 5 and issueResolved must be a boolean', 400, 'VALIDATION_ERROR');
    }
    const ticket = await findAccessibleTicket(req);
    if (!['Resolved', 'Closed'].includes(ticket.status)) {
      throw new AppError('Feedback can only be submitted after resolution', 409, 'INVALID_FEEDBACK_STATE');
    }
    if (ticket.feedbackRating !== null && ticket.feedbackRating !== undefined) {
      throw new AppError('Feedback has already been submitted for this ticket', 409, 'FEEDBACK_EXISTS');
    }
    ticket.feedbackRating = rating;
    ticket.responseTimeRating = responseTimeRating;
    ticket.technicalKnowledgeRating = technicalKnowledgeRating;
    ticket.communicationRating = communicationRating;
    ticket.solutionQualityRating = solutionQualityRating;
    ticket.feedbackComment = comment;
    ticket.issueResolved = req.body.issueResolved;
    ticket.feedbackSubmittedAt = new Date();
    recordActivity(ticket, {
      action: 'feedback_submitted',
      details: `Employee submitted a ${rating}-star rating`,
      user: req.user,
    });
    await ticket.save();
    await auditTicket(req, ticket, 'ticket_feedback_submitted', `Employee submitted a ${rating}-star rating`);

    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    next(error);
  }
}
