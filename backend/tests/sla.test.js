import { afterEach, describe, expect, it, vi } from 'vitest';
import SlaPolicy from '../models/SlaPolicy.js';
import { calculateSlaDeadline, isTicketOverdue, SLA_HOURS } from '../services/slaService.js';
import { getConfiguredSlaHours } from '../services/slaPolicyService.js';

describe('SLA service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses demonstration SLA durations', () => {
    expect(SLA_HOURS).toEqual({ Critical: 1, High: 4, Medium: 24, Low: 48 });
  });

  it('calculates deadlines from the creation timestamp', () => {
    const created = new Date('2026-01-01T00:00:00.000Z');
    expect(calculateSlaDeadline('Critical', created).toISOString()).toBe('2026-01-01T01:00:00.000Z');
  });

  it('detects unresolved overdue tickets', () => {
    const ticket = { status: 'Open', slaDeadline: new Date('2026-01-01T00:00:00.000Z') };
    expect(isTicketOverdue(ticket, new Date('2026-01-01T00:01:00.000Z'))).toBe(true);
  });

  it('uses resolution time for resolved ticket compliance', () => {
    const ticket = {
      status: 'Resolved',
      slaDeadline: new Date('2026-01-01T01:00:00.000Z'),
      resolvedAt: new Date('2026-01-01T02:00:00.000Z'),
    };
    expect(isTicketOverdue(ticket)).toBe(true);
  });

  it('uses the administrator-configured policy when available', async () => {
    const policy = { responseHours: { Critical: 0.5, High: 2, Medium: 12, Low: 36 } };
    vi.spyOn(SlaPolicy, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(policy) });

    await expect(getConfiguredSlaHours()).resolves.toEqual(policy.responseHours);
    expect(SlaPolicy.findOne).toHaveBeenCalledWith({ key: 'default' });
  });

  it('uses default SLA targets when no policy has been configured', async () => {
    vi.spyOn(SlaPolicy, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(null) });

    await expect(getConfiguredSlaHours()).resolves.toEqual(SLA_HOURS);
  });
});
