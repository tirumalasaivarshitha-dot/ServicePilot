import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorRole: { type: String, enum: ['Employee', 'Technician', 'Admin', 'Public', 'System'], required: true },
  action: { type: String, required: true, trim: true, maxlength: 100 },
  resourceType: { type: String, enum: ['User', 'Ticket', 'TechnicianInvitation', 'SlaPolicy'], required: true },
  resourceId: { type: mongoose.Schema.Types.ObjectId, default: null },
  details: { type: String, trim: true, maxlength: 2000, default: '' },
  previousStatus: { type: String, default: '' },
  newStatus: { type: String, default: '' },
  reason: { type: String, trim: true, maxlength: 1000, default: '' },
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
