import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
    ticketId: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'ticket_created',
        'ticket_assigned',
        'status_changed',
        'ticket_resolved',
        'ticket_reopened',
        'ticket_revoked',
        'new_message',
        'sla_violation',
      ],
    },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    dedupeKey: { type: String, required: true, unique: true },
    readAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

notificationSchema.index({ recipient: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
