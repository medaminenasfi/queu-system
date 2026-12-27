import { describe, expect, it } from 'vitest';
import { estimateLine, realMinutes } from './estimate.js';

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

describe('real duration of a service', () => {
  const times = (recent: number[], avgMinutes = 20) => realMinutes({ avgMinutes, recent });
  it('moves from the figure of the owner to the last 10 customers', () => {
    expect(times([])).toBe(20);
    expect(times([30])).toBe(21);
    expect(times(Array<number>(10).fill(30))).toBe(30);
    // Older customers no longer count
    expect(times([...Array<number>(10).fill(30), 1, 1, 1])).toBe(30);
  });
  it('ignores a counter that was left running, and a button pressed twice', () => {
    expect(times([600])).toBe(24);
    expect(times([0])).toBe(18.1);
  });
  it('is closer to reality than the fixed figure when the shop is slower than planned', () => {
    const actual = [31, 28, 35, 30, 27, 33, 29, 32, 30, 34, 31, 29, 33];
    const error = (estimate: (index: number) => number) =>
      actual.slice(3).reduce((sum, real, i) => sum + Math.abs(real - estimate(i + 3)), 0);
    const learned = error((i) => times(actual.slice(0, i).reverse()));
    expect(learned).toBeLessThan(error(() => 20) * 0.7);
  });
});
