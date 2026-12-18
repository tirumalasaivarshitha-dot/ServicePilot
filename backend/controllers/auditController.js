import AuditLog from '../models/AuditLog.js';

export async function listAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
    const filter = {};
    if (['User', 'Ticket', 'TechnicianInvitation', 'SlaPolicy'].includes(req.query.resourceType)) {
      filter.resourceType = req.query.resourceType;
    }
    if (req.query.action) filter.action = String(req.query.action).slice(0, 100);
    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      AuditLog.countDocuments(filter),
    ]);
    res.status(200).json({
      success: true,
      data: { logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (error) {
    next(error);
  }
}
