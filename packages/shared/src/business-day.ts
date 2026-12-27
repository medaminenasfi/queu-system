import { DAYS, type OpeningHours } from './accounts.js';

const DAY_MS = 24 * 3600 * 1000;

/**
 * The wall clock of a timezone, stored in the UTC fields of a Date. Only compare it with other
 * wall clocks: it is not a real moment.
 */
export function wallClock(moment: Date, timezone: string): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(moment);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return new Date(
    Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')),
  );
}

const startOfDay = (wall: Date) => new Date(Math.floor(wall.getTime() / DAY_MS) * DAY_MS);

/** When the business finally closes on a wall-clock day. Hours may end after midnight. */
function closingOf(day: Date, hours: OpeningHours): Date | null {
  const periods = hours[DAYS[(day.getUTCDay() + 6) % 7]!] ?? [];
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const ends = periods.map(
    ({ open, close }) => minutes(close) + (minutes(close) < minutes(open) ? 24 * 60 : 0),
  );
  return ends.length > 0 ? new Date(day.getTime() + Math.max(...ends) * 60_000) : null;
}

/**
 * The date that owns a ticket, at midnight UTC. It changes at local midnight, except while
 * yesterday's opening hours are still running: nobody loses their turn at midnight in Ramadan.
 */
export function serviceDateOf(now: Date, timezone: string, hours: OpeningHours | null): Date {
  const wall = wallClock(now, timezone);
  const today = startOfDay(wall);
  const yesterday = new Date(today.getTime() - DAY_MS);
  const closing = hours && closingOf(yesterday, hours);
  return closing && wall < closing ? yesterday : today;
}

/** Did a closing time pass between these two moments? */
export function closedBetween(
  from: Date,
  to: Date,
  timezone: string,
  hours: OpeningHours | null,
): boolean {
  if (!hours) return false;
  const [start, end] = [wallClock(from, timezone), wallClock(to, timezone)];
  // Longer than a week: every day of the week was seen
  const today = startOfDay(end).getTime();
  return Array.from({ length: 9 }, (_, index) => new Date(today - index * DAY_MS))
    .map((day) => closingOf(day, hours))
    .some((closing) => closing !== null && closing > start && closing <= end);
}
