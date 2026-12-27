import { Injectable } from '@nestjs/common';
import {
  effectivePlan,
  type FeedbackItem,
  hasFeature,
  type LocalizedText,
  type Platform,
  type ProFeature,
  STATS_RANGES,
  type StatsDay,
  type StatsHour,
  type StatsOverview,
  type StatsRange,
} from '@dowr/shared';
import { AppError } from '../common/app-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { serviceDate } from './live.service.js';

const DAY_MS = 24 * 3600 * 1000;
const FEEDBACK_SHOWN = 100;
/** Minutes between joining and the call. */
const WAIT = Prisma.sql`
  (avg(extract(epoch FROM t."calledAt" - t."joinedAt")) FILTER (WHERE t."calledAt" IS NOT NULL) / 60)::float8`;

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  /** "Served today" is for everyone. The rest needs Pro Ultimate. */
  async overview(businessId: string, range: StatsRange): Promise<StatsOverview> {
    const { hasStats, period } = await this.scope(businessId, range);
    if (!hasStats && range !== 'today') throw notIncluded('statistics');
    const rows = await this.prisma.$queryRaw<
      {
        platform: Platform | null;
        tickets: number;
        served: number;
        noShows: number;
        left: number;
      }[]
    >`
      SELECT t.platform, count(*)::int AS tickets,
        (count(*) FILTER (WHERE t.status = 'SERVED'))::int AS served,
        (count(*) FILTER (WHERE t.status = 'NO_SHOW'))::int AS "noShows",
        (count(*) FILTER (WHERE t.status = 'CANCELLED'))::int AS left
      FROM "Ticket" t JOIN "Queue" q ON q.id = t."queueId"
      WHERE ${period} GROUP BY t.platform ORDER BY t.platform`;
    const sum = (key: 'tickets' | 'served' | 'noShows' | 'left') =>
      rows.reduce((total, row) => total + row[key], 0);
    const [served, noShows] = [sum('served'), sum('noShows')];
    if (!hasStats) return { served, details: null };

    const [average] = await this.prisma.$queryRaw<{ wait: number | null }[]>`
      SELECT ${WAIT} AS wait FROM "Ticket" t JOIN "Queue" q ON q.id = t."queueId"
      WHERE ${period}`;
    return {
      served,
      details: {
        tickets: sum('tickets'),
        waitMinutes: average?.wait ?? null,
        noShows,
        noShowRate: served + noShows > 0 ? noShows / (served + noShows) : null,
        left: sum('left'),
        platforms: rows.flatMap(({ platform, tickets, noShows }) =>
          platform ? [{ platform, tickets, noShows }] : [],
        ),
      },
    };
  }

  async days(businessId: string, range: StatsRange): Promise<StatsDay[]> {
    const { hasStats, period, dates } = await this.scope(businessId, range);
    if (!hasStats) throw notIncluded('statistics');
    const rows = await this.prisma.$queryRaw<StatsDay[]>`
      SELECT to_char(t."serviceDate", 'YYYY-MM-DD') AS date,
        (count(*) FILTER (WHERE t.status = 'SERVED'))::int AS served, ${WAIT} AS "waitMinutes"
      FROM "Ticket" t JOIN "Queue" q ON q.id = t."queueId"
      WHERE ${period} GROUP BY 1`;
    return dates.map(
      (date) => rows.find((row) => row.date === date) ?? { date, served: 0, waitMinutes: null },
    );
  }

  async hours(businessId: string, range: StatsRange): Promise<StatsHour[]> {
    const { hasStats, period, timezone } = await this.scope(businessId, range);
    if (!hasStats) throw notIncluded('statistics');
    return this.prisma.$queryRaw<StatsHour[]>`
      SELECT (extract(isodow FROM moment) - 1)::int AS day, extract(hour FROM moment)::int AS hour,
        count(*)::int AS tickets
      FROM (
        SELECT t."joinedAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timezone} AS moment
        FROM "Ticket" t JOIN "Queue" q ON q.id = t."queueId" WHERE ${period}
      ) joined
      GROUP BY 1, 2 ORDER BY 1, 2`;
  }

  /** All of it, newest first. Never sorted or filtered by rating. */
  async feedback(businessId: string): Promise<FeedbackItem[]> {
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    if (!hasFeature(effectivePlan(business), 'thanks')) throw notIncluded('thanks');
    const rows = await this.prisma.feedback.findMany({
      where: { ticket: { queue: { businessId } } },
      orderBy: { createdAt: 'desc' },
      take: FEEDBACK_SHOWN,
      include: { ticket: { include: { service: true } } },
    });
    return rows.map(({ id, rating, comment, createdAt, ticket }) => ({
      id,
      rating,
      comment,
      service: ticket.service.name as LocalizedText,
      createdAt: createdAt.toISOString(),
    }));
  }

  private async scope(businessId: string, range: StatsRange) {
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    const today = serviceDate(business).getTime();
    const days = STATS_RANGES[range];
    const dates = Array.from({ length: days }, (_, index) =>
      new Date(today - (days - 1 - index) * DAY_MS).toISOString().slice(0, 10),
    );
    return {
      hasStats: hasFeature(effectivePlan(business), 'statistics'),
      timezone: business.timezone,
      dates,
      period: Prisma.sql`q."businessId" = ${businessId}
        AND t."serviceDate" BETWEEN ${dates[0]}::date AND ${dates.at(-1)}::date`,
    };
  }
}

const notIncluded = (feature: ProFeature) =>
  new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature });
