import { describe, expect, it } from 'vitest';
import { calculatePriority } from '../services/priorityService.js';

describe('calculatePriority', () => {
  const matrix = [
    ['High', 'High', 'Critical'], ['High', 'Medium', 'High'], ['High', 'Low', 'Medium'],
    ['Medium', 'High', 'High'], ['Medium', 'Medium', 'Medium'], ['Medium', 'Low', 'Low'],
    ['Low', 'High', 'Medium'], ['Low', 'Medium', 'Low'], ['Low', 'Low', 'Low'],
  ];

  it.each(matrix)('maps %s impact and %s urgency to %s', (impact, urgency, expected) => {
    expect(calculatePriority(impact, urgency)).toBe(expected);
  });

  it('rejects invalid values', () => {
    expect(() => calculatePriority('Critical', 'High')).toThrow();
  });
});
