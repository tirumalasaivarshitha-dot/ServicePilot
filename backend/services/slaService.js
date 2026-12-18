export const SLA_HOURS = Object.freeze({
  Critical: 1,
  High: 4,
  Medium: 24,
  Low: 48,
});

export function calculateSlaDeadline(priority, createdAt = new Date(), policy = SLA_HOURS) {
  const hours = policy[priority];
  if (!hours) throw new Error('Invalid ticket priority');
  return new Date(createdAt.getTime() + hours * 60 * 60 * 1000);
}

export function isTicketOverdue(ticket, now = new Date()) {
  if (!ticket?.slaDeadline) return false;
  if (ticket.status === 'Revoked') return false;
  if (['Resolved', 'Closed', 'Revoked'].includes(ticket.status) && ticket.resolvedAt) {
    return new Date(ticket.resolvedAt).getTime() > new Date(ticket.slaDeadline).getTime();
  }
  return now.getTime() > new Date(ticket.slaDeadline).getTime();
}
