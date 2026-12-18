import { afterEach, describe, expect, it, vi } from 'vitest';
import Ticket from '../models/Ticket.js';
import KnowledgeArticle from '../models/KnowledgeArticle.js';
import { getEmployeeDashboard } from '../controllers/dashboardController.js';

function queryResult(value) {
  return {
    populate() { return this; },
    sort() { return this; },
    limit() { return this; },
    select() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('employee dashboard', () => {
  it('scopes every ticket statistic and result to the authenticated employee', async () => {
    const employeeId = '507f1f77bcf86cd799439011';
    const countDocuments = vi.spyOn(Ticket, 'countDocuments')
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);
    const find = vi.spyOn(Ticket, 'find').mockReturnValue(queryResult([]));
    vi.spyOn(Ticket, 'aggregate').mockResolvedValue([]);
    vi.spyOn(KnowledgeArticle, 'find').mockReturnValue(queryResult([]));
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await getEmployeeDashboard(
      { user: { _id: employeeId, name: 'Employee', department: 'Engineering' } },
      response,
      vi.fn(),
    );

    expect(countDocuments).toHaveBeenNthCalledWith(1, { createdBy: employeeId });
    expect(countDocuments).toHaveBeenNthCalledWith(2, { createdBy: employeeId, status: 'Open' });
    expect(countDocuments.mock.calls.slice(1).every(([filter]) => filter.createdBy === employeeId)).toBe(true);
    expect(find).toHaveBeenCalledTimes(2);
    expect(find.mock.calls.every(([filter]) => filter.createdBy === employeeId)).toBe(true);
    expect(response.json.mock.calls[0][0].data.counts).toEqual({
      total: 4,
      open: 2,
      pending: 2,
      inProgress: 1,
      resolved: 1,
      revoked: 0,
      overdue: 1,
    });
  });
});
