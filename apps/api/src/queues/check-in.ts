import type { Queue, Ticket } from '../generated/prisma/client.js';

/** Joined online, and not at the door yet. */
export const needsCheckIn = (ticket: Pick<Ticket, 'source' | 'checkedInAt'>) =>
  ticket.source === 'REMOTE' && !ticket.checkedInAt;

/**
 * When a call ends without anyone. "I'm coming" gives the same time again, once. People who joined
 * online have their own time to reach the door, then the normal time. TimersService has the same
 * rule in SQL.
 */
export function noShowDeadline(
  ticket: Pick<Ticket, 'calledAt' | 'comingAt' | 'source' | 'checkedInAt'>,
  queue: Pick<Queue, 'noShowAfterMin' | 'checkInMin'>,
) {
  const { calledAt, checkedInAt, comingAt } = ticket;
  if (!calledAt) return null;
  if (needsCheckIn(ticket)) return new Date(calledAt.getTime() + queue.checkInMin * 60_000);
  const start = Math.max(calledAt.getTime(), checkedInAt?.getTime() ?? 0);
  return new Date(start + queue.noShowAfterMin * (comingAt ? 2 : 1) * 60_000);
}
