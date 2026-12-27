import { describe, expect, it } from 'vitest';
import { estimateLine } from './estimate.js';

const any = (minutes: number) => ({ minutes, preferredCounterId: null });
const wants = (preferredCounterId: string, minutes: number) => ({ minutes, preferredCounterId });

describe('estimated wait', () => {
  it('matches the simple formula: people ahead × duration ÷ counters', () => {
    const line = Array.from({ length: 5 }, () => any(20));
    expect(estimateLine(line, 2).map((item) => item.waitMinutes)).toEqual([0, 10, 20, 30, 40]);
    expect(estimateLine(line, 0)[4]).toEqual({ ahead: 4, waitMinutes: 80 });
  });
  it("counts only that person's line when someone was chosen", () => {
    const line = [wants('karim', 30), wants('sami', 60), wants('karim', 30), wants('karim', 30)];
    expect(estimateLine(line, 2)).toEqual([
      { ahead: 0, waitMinutes: 0 },
      { ahead: 0, waitMinutes: 0 },
      { ahead: 1, waitMinutes: 30 },
      { ahead: 2, waitMinutes: 60 },
    ]);
  });
  it('shares the people who accept anyone between the counters', () => {
    expect(estimateLine([any(20), wants('karim', 30), wants('karim', 10)], 2)[2]).toEqual({
      ahead: 2,
      waitMinutes: 40,
    });
  });
});
