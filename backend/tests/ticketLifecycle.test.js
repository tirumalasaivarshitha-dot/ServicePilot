import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Ticket from '../models/Ticket.js';
import AuditLog from '../models/AuditLog.js';
import User from '../models/User.js';
import {
  archiveTicket,
  assignTicket,
  listTickets,
  restoreTicket,
  revokeTicket,
  submitFeedback,
  updateStatus,
} from '../controllers/ticketController.js';

function queryResult(value) {
  return {
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

function makeResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

function makeTicket(overrides = {}) {
  return {
    status: 'Resolved',
    assignedTechnician: null,
    resolutionNotes: 'The issue was fixed.',
    feedbackRating: null,
    activityHistory: [],
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(AuditLog, 'create').mockResolvedValue({});
});

describe('employee ticket lifecycle', () => {
  it('searches tickets by ticket ID or title', async () => {
    const find = vi.spyOn(Ticket, 'find').mockReturnValue(queryResult([]));
    vi.spyOn(Ticket, 'countDocuments').mockResolvedValue(0);
    const response = makeResponse();

    await listTickets(
      { user: { role: 'Employee', _id: 'employee-id' }, query: { search: 'SP-0042' } },
      response,
      vi.fn(),
    );

    expect(find).toHaveBeenCalledWith({
      createdBy: 'employee-id',
      archivedAt: null,
      $or: [
        { ticketId: { $regex: 'SP-0042', $options: 'i' } },
        { title: { $regex: 'SP-0042', $options: 'i' } },
      ],
    });
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('allows an employee to close their own resolved ticket', async () => {
    const ticket = makeTicket();
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const response = makeResponse();

    await updateStatus(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'Closed' },
        user: { role: 'Employee', _id: 'employee-id' },
      },
      response,
      vi.fn(),
    );

    expect(ticket.status).toBe('Closed');
    expect(ticket.save).toHaveBeenCalledOnce();
    expect(ticket.activityHistory[0].action).toBe('status_changed');
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('requires a reason before reopening a ticket', async () => {
    const ticket = makeTicket({ status: 'Closed' });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const next = vi.fn();

    await updateStatus(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'Reopened', reopenReason: '   ' },
        user: { role: 'Employee', _id: 'employee-id' },
      },
      makeResponse(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'VALIDATION_ERROR' }));
    expect(ticket.save).not.toHaveBeenCalled();
  });

  it('requires a complete resolution report before a technician can resolve a ticket', async () => {
    const ticket = makeTicket({
      status: 'In Progress',
      assignedTechnician: { _id: { equals: (id) => id === 'technician-id' } },
    });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const next = vi.fn();

    await updateStatus(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { status: 'Resolved', resolutionReport: { problemIdentified: 'A problem' } },
        user: { role: 'Technician', _id: 'technician-id' },
      },
      makeResponse(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'RESOLUTION_REPORT_REQUIRED' }));
    expect(ticket.save).not.toHaveBeenCalled();
  });

  it('records a complete technician resolution report in ticket history', async () => {
    const ticket = makeTicket({
      status: 'In Progress',
      assignedTechnician: { _id: { equals: (id) => id === 'technician-id' } },
      createdBy: null,
    });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const response = makeResponse();

    await updateStatus(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: {
          status: 'Resolved',
          resolutionReport: {
            problemIdentified: 'The service was unavailable',
            rootCause: 'Expired certificate',
            troubleshootingSteps: 'Checked service logs',
            solutionImplemented: 'Renewed the certificate',
            preventionRecommendations: 'Monitor expiry dates',
          },
        },
        user: { role: 'Technician', _id: 'technician-id', name: 'Technician' },
      },
      response,
      vi.fn(),
    );

    expect(ticket.status).toBe('Resolved');
    expect(ticket.resolutionReport).toEqual(expect.objectContaining({
      problemIdentified: 'The service was unavailable',
      rootCause: 'Expired certificate',
      solutionImplemented: 'Renewed the certificate',
      technician: 'technician-id',
      resolvedAt: expect.any(Date),
    }));
    expect(ticket.activityHistory[0]).toEqual(expect.objectContaining({
      action: 'resolved',
      previousStatus: 'In Progress',
      newStatus: 'Resolved',
      performedByRole: 'Technician',
    }));
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('allows an employee to revoke a pre-work ticket with a reason', async () => {
    const ticket = makeTicket({
      status: 'Assigned',
      createdBy: 'employee-id',
      assignedTechnician: null,
    });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const response = makeResponse();

    await revokeTicket(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { reason: 'Request is no longer needed' },
        user: { role: 'Employee', _id: 'employee-id', name: 'Employee' },
      },
      response,
      vi.fn(),
    );

    expect(ticket.status).toBe('Revoked');
    expect(ticket.revocationReason).toBe('Request is no longer needed');
    expect(ticket.activityHistory[0]).toEqual(expect.objectContaining({
      action: 'revoked',
      previousStatus: 'Assigned',
      newStatus: 'Revoked',
      reason: 'Request is no longer needed',
    }));
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it('prevents employees from revoking tickets after work starts', async () => {
    const ticket = makeTicket({ status: 'In Progress' });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const next = vi.fn();

    await revokeTicket(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { reason: 'No longer needed' },
        user: { role: 'Employee', _id: 'employee-id' },
      },
      makeResponse(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'ADMIN_INTERVENTION_REQUIRED' }));
    expect(ticket.save).not.toHaveBeenCalled();
  });

  it('does not reassign terminal tickets', async () => {
    const ticket = makeTicket({ status: 'Resolved' });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const findTechnician = vi.spyOn(User, 'findOne');
    const next = vi.fn();

    await assignTicket(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: { technicianId: '507f1f77bcf86cd799439012' },
        user: { role: 'Admin', _id: 'admin-id' },
      },
      makeResponse(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'INVALID_TICKET_STATE' }));
    expect(findTechnician).not.toHaveBeenCalled();
  });

  it('archives and restores a ticket without deleting its record', async () => {
    const ticket = makeTicket({
      _id: '507f1f77bcf86cd799439011',
      archivedAt: null,
      status: 'Closed',
    });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const archiveResponse = makeResponse();

    await archiveTicket(
      { params: { id: ticket._id }, body: { reason: 'Retention period started' }, user: { role: 'Admin', _id: 'admin-id', name: 'Admin' } },
      archiveResponse,
      vi.fn(),
    );

    expect(ticket.archivedAt).toBeInstanceOf(Date);
    expect(ticket.save).toHaveBeenCalledOnce();
    expect(archiveResponse.status).toHaveBeenCalledWith(200);

    vi.spyOn(Ticket, 'findById').mockResolvedValue(ticket);
    const restoreResponse = makeResponse();
    await restoreTicket(
      { params: { id: ticket._id }, user: { role: 'Admin', _id: 'admin-id', name: 'Admin' } },
      restoreResponse,
      vi.fn(),
    );

    expect(ticket.archivedAt).toBeNull();
    expect(ticket.save).toHaveBeenCalledTimes(2);
    expect(restoreResponse.status).toHaveBeenCalledWith(200);
  });

  it('does not allow feedback to be submitted twice', async () => {
    const ticket = makeTicket({ feedbackRating: 5 });
    vi.spyOn(Ticket, 'findOne').mockReturnValue(queryResult(ticket));
    const next = vi.fn();

    await submitFeedback(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        body: {
          rating: 4,
          responseTimeRating: 4,
          technicalKnowledgeRating: 4,
          communicationRating: 5,
          solutionQualityRating: 5,
          issueResolved: true,
        },
        user: { role: 'Employee', _id: 'employee-id' },
      },
      makeResponse(),
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'FEEDBACK_EXISTS' }));
    expect(ticket.save).not.toHaveBeenCalled();
  });
});
