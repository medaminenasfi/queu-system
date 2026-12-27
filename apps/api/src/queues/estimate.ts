interface Waiting {
  minutes: number;
  preferredCounterId: string | null;
}

/**
 * People ahead and estimated wait of every ticket, in line order: service durations of the
 * people ahead ÷ active counters. Someone who chose a person waits for that person: everyone else
 * who chose them, plus their share of the people who accept anyone.
 */
export function estimateLine(line: Waiting[], activeCounters: number) {
  const counters = Math.max(1, activeCounters);
  const all = { people: 0, minutes: 0 };
  const anyone = { people: 0, minutes: 0 };
  const persons = new Map<string, { people: number; minutes: number }>();

  return line.map(({ minutes, preferredCounterId }) => {
    const own = preferredCounterId ? persons.get(preferredCounterId) : undefined;
    const result = preferredCounterId
      ? {
          ahead: anyone.people + (own?.people ?? 0),
          waitMinutes: Math.round((own?.minutes ?? 0) + anyone.minutes / counters),
        }
      : { ahead: all.people, waitMinutes: Math.round(all.minutes / counters) };

    const total = own ?? { people: 0, minutes: 0 };
    if (preferredCounterId) persons.set(preferredCounterId, total);
    for (const sum of [all, preferredCounterId ? total : anyone]) {
      sum.people += 1;
      sum.minutes += minutes;
    }
    return result;
  });
}
