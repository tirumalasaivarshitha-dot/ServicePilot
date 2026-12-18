import { createHash } from 'node:crypto';

export function hashTechnicianInvitationCode(code) {
  return createHash('sha256').update(code).digest('hex');
}
