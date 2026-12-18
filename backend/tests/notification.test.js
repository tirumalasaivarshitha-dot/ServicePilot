import { afterEach, describe, expect, it, vi } from 'vitest';
import Notification from '../models/Notification.js';
import Ticket from '../models/Ticket.js';
import {
  listNotifications,
  markNotificationRead,
} from '../controllers/notificationController.js';

function queryResult(value) {
  return {
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('notifications', () => {
  it('creates one SLA notification and returns only the employee’s notifications', async () => {
    const employeeId = '507f1f77bcf86cd799439011';
    const ticket = {
      _id: '507f1f77bcf86cd799439012',
      ticketId: 'SP-0042',
      slaDeadline: new Date('2026-01-01T00:00:00.000Z'),
    };
    const notification = { _id: 'notice-1', recipient: employeeId, ticketId: ticket.ticketId };
    const ticketFind = vi.spyOn(Ticket, 'find').mockReturnValue(queryResult([ticket]));
    const notificationUpsert = vi.spyOn(Notification, 'updateOne').mockResolvedValue({});
    const notificationFind = vi.spyOn(Notification, 'find').mockReturnValue(queryResult([notification]));
    vi.spyOn(Notification, 'countDocuments').mockResolvedValue(1);
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await listNotifications({ user: { _id: employeeId, role: 'Employee' }, query: {} }, response, vi.fn());

    expect(ticketFind).toHaveBeenCalledWith(expect.objectContaining({
      createdBy: employeeId,
      status: { $nin: ['Resolved', 'Closed'] },
    }));
    expect(notificationUpsert).toHaveBeenCalledWith(
      { dedupeKey: `sla:${ticket._id}:${employeeId}:${ticket.slaDeadline.getTime()}` },
      { $setOnInsert: expect.objectContaining({ recipient: employeeId, type: 'sla_violation' }) },
      { upsert: true },
    );
    expect(notificationFind).toHaveBeenCalledWith({ recipient: employeeId });
    expect(response.json.mock.calls[0][0].data.unreadCount).toBe(1);
  });

  it('marks a notification read only for its recipient', async () => {
    const recipient = '507f1f77bcf86cd799439011';
    const findOneAndUpdate = vi.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue({ _id: '507f1f77bcf86cd799439012' });
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await markNotificationRead(
      { params: { id: '507f1f77bcf86cd799439012' }, user: { _id: recipient } },
      response,
      vi.fn(),
    );

    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { _id: '507f1f77bcf86cd799439012', recipient },
      { $set: { readAt: expect.any(Date) } },
      { new: true },
    );
    expect(response.status).toHaveBeenCalledWith(200);
  });
});
