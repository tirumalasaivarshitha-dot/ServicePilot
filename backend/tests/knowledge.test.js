import { afterEach, describe, expect, it, vi } from 'vitest';
import KnowledgeArticle from '../models/KnowledgeArticle.js';
import { submitArticleFeedback } from '../controllers/knowledgeController.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('knowledge article feedback', () => {
  it('updates the employee’s existing helpfulness vote instead of duplicating it', async () => {
    const employeeId = '507f1f77bcf86cd799439011';
    const vote = {
      user: { equals: (id) => id === employeeId },
      helpful: false,
    };
    const article = {
      feedback: [vote],
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(KnowledgeArticle, 'findById').mockResolvedValue(article);
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };

    await submitArticleFeedback(
      { params: { id: '507f1f77bcf86cd799439012' }, body: { helpful: true }, user: { _id: employeeId } },
      response,
      vi.fn(),
    );

    expect(article.feedback).toHaveLength(1);
    expect(vote.helpful).toBe(true);
    expect(article.save).toHaveBeenCalledOnce();
    expect(response.json.mock.calls[0][0].data).toEqual({
      helpfulCount: 1,
      notHelpfulCount: 0,
      userVote: true,
    });
  });
});
