import { Injectable, Logger } from '@nestjs/common';
import { closedBetween, effectivePlan, hasFeature, type OpeningHours } from '@dowr/shared';
import * as Sentry from '@sentry/node';
import { JobsService } from '../jobs/jobs.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LineService } from './line.service.js';
import { serviceDate } from './live.service.js';
import { QueuesService } from './queues.service.js';

/**
 * Looks in PostgreSQL for work that is due, instead of keeping one timer per ticket in Redis.
 * Losing Redis therefore only delays a no-show; it never forgets one.
 */
@Injectable()
export class TimersService {
  private readonly logger = new Logger('Timers');

  constructor(
    private readonly prisma: PrismaService,
    private readonly line: LineService,
    private readonly queues: QueuesService,
    jobs: JobsService,
  ) {
    jobs.every('queue-no-shows', 5_000, () => this.noShows());
    jobs.every('queue-day', 60_000, () => this.day());
  }

  async noShows() {
    const due = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM "Ticket" t JOIN "Queue" q ON q.id = t."queueId"
      WHERE t.status = 'CALLED' AND t."calledAt" + make_interval(
        mins => q."noShowAfterMin" * CASE WHEN t."comingAt" IS NULL THEN 1 ELSE 2 END
      ) <= (now() AT TIME ZONE 'UTC')`;
    await this.each(due, ({ id }) => this.line.expireCall(id));
  }

  async day(now = new Date()) {
    const include = { business: true } as const;
    const open = await this.prisma.queue.findMany({
      where: { autoClose: true, state: { not: 'CLOSED' }, openedAt: { not: null } },
      include,
    });
    await this.each(open, async ({ id, openedAt, business }) => {
      const hours = business.openingHours as OpeningHours | null;
      const isPaid = hasFeature(effectivePlan(business, now), 'autoClose');
      if (isPaid && openedAt && closedBetween(openedAt, now, business.timezone, hours)) {
        await this.queues.autoClose(id, openedAt);
      }
    });

    const waiting = await this.prisma.ticket.groupBy({
      by: ['queueId'],
      where: { status: 'WAITING' },
      _min: { serviceDate: true },
    });
    const queues = await this.prisma.queue.findMany({
      where: { id: { in: waiting.map(({ queueId }) => queueId) } },
      include,
    });
    await this.each(queues, async ({ id, business }) => {
      const oldest = waiting.find(({ queueId }) => queueId === id)?._min.serviceDate;
      if (oldest && oldest < serviceDate(business, now)) await this.line.expireDay(id, now);
    });
  }

  /** One failing queue must not stop the others. */
  private async each<T>(items: T[], work: (item: T) => Promise<unknown>) {
    for (const item of items) {
      try {
        await work(item);
      } catch (error) {
        Sentry.captureException(error);
        this.logger.error((error as Error).stack ?? String(error));
      }
    }
  }
}
