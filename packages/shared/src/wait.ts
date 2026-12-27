/** Nobody needs "about 23 min": an estimate is honest as a range, in steps of five minutes. */
export function waitRange(minutes: number): { low: number; high: number } {
  const step = (value: number) => value / 5;
  return {
    low: Math.floor(step(minutes * 0.85)) * 5,
    high: Math.max(5, Math.ceil(step(minutes * 1.15)) * 5),
  };
}
