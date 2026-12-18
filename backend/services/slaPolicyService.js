import SlaPolicy from '../models/SlaPolicy.js';
import { SLA_HOURS } from './slaService.js';

export async function getConfiguredSlaHours() {
  const policy = await SlaPolicy.findOne({ key: 'default' }).lean();
  return policy?.responseHours || SLA_HOURS;
}
