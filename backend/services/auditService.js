import AuditLog from '../models/AuditLog.js';

export async function recordAudit({
  actor = null,
  actorRole = 'System',
  action,
  resourceType,
  resourceId = null,
  details = '',
  previousStatus = '',
  newStatus = '',
  reason = '',
}) {
  await AuditLog.create({
    actor: actor?._id || actor,
    actorRole,
    action,
    resourceType,
    resourceId,
    details,
    previousStatus,
    newStatus,
    reason,
  });
}
