import SlaPolicy from '../models/SlaPolicy.js';
import { SLA_HOURS } from '../services/slaService.js';
import AppError from '../utils/AppError.js';
import { recordAudit } from '../services/auditService.js';

export async function getSlaSettings(_req, res, next) {
  try {
    const policy = await SlaPolicy.findOne({ key: 'default' }).lean();
    res.status(200).json({ success: true, data: policy?.responseHours || SLA_HOURS });
  } catch (error) {
    next(error);
  }
}

export async function updateSlaSettings(req, res, next) {
  try {
    const { responseHours } = req.body;
    const priorities = Object.keys(SLA_HOURS);
    if (
      !responseHours
      || priorities.some((priority) => (
        typeof responseHours[priority] !== 'number'
        || !Number.isFinite(responseHours[priority])
        || responseHours[priority] < 0.25
        || responseHours[priority] > 720
      ))
    ) {
      throw new AppError('Provide a response time from 0.25 to 720 hours for each priority', 400, 'VALIDATION_ERROR');
    }

    const previous = await SlaPolicy.findOne({ key: 'default' }).lean();
    const policy = await SlaPolicy.findOneAndUpdate(
      { key: 'default' },
      { $set: { responseHours, updatedBy: req.user._id } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
    await recordAudit({
      actor: req.user,
      actorRole: req.user.role,
      action: 'sla_policy_updated',
      resourceType: 'SlaPolicy',
      resourceId: policy._id,
      details: 'Updated response-time policy by priority',
      previousStatus: JSON.stringify(previous?.responseHours || SLA_HOURS),
      newStatus: JSON.stringify(policy.responseHours),
    });
    res.status(200).json({ success: true, data: policy.responseHours });
  } catch (error) {
    next(error);
  }
}
