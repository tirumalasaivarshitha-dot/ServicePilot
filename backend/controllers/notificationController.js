import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Ticket from '../models/Ticket.js';
import AppError from '../utils/AppError.js';
import { createNotification } from '../services/notificationService.js';

function visibleTicketFilter(user) {
  if (user.role === 'Employee') return { createdBy: user._id };
  if (user.role === 'Technician') return { assignedTechnician: user._id };
  return {};
}

export async function listNotifications(req, res, next) {
  try {
    const now = new Date();
    const overdueTickets = await Ticket.find({
      ...visibleTicketFilter(req.user),
      status: { $nin: ['Resolved', 'Closed'] },
      slaDeadline: { $lt: now },
    }).select('ticketId slaDeadline').limit(100);

    await Promise.all(overdueTickets.map((ticket) => createNotification({
      recipient: req.user._id,
      ticket: ticket._id,
      ticketId: ticket.ticketId,
      type: 'sla_violation',
      message: `SLA deadline passed for ${ticket.ticketId}.`,
      dedupeKey: `sla:${ticket._id}:${req.user._id}:${ticket.slaDeadline.getTime()}`,
    })));

    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: req.user._id })
        .sort({ createdAt: -1 })
        .limit(limit),
      Notification.countDocuments({ recipient: req.user._id, readAt: null }),
    ]);

    res.status(200).json({ success: true, data: { notifications, unreadCount } });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid notification ID', 400, 'INVALID_ID');
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notification) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
    res.status(200).json({ success: true, data: notification });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    res.status(200).json({ success: true, data: { updatedCount: result.modifiedCount } });
  } catch (error) {
    next(error);
  }
}
