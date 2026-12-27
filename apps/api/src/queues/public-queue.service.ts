import { Inject, Injectable } from '@nestjs/common';
import {
  effectivePlan,
  hasFeature,
  hasRoom,
  type JoinBlock,
  type joinSchema,
  type LocalizedText,
  type OpeningHours,
  type PublicBusiness,
  type PublicQueue,
  type PublicQueueSummary,
  type pushSubscriptionSchema,
  type TicketDetails,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { toPublicBusiness } from '../entry-points/entry-points.service.js';
import { JoinSessionService } from '../entry-points/join-session.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { estimateLine } from './estimate.js';
import { AlertsService } from './alerts.service.js';
import { LineService } from './line.service.js';
import { LiveService, serviceDate } from './live.service.js';
import { IN_QUEUE } from './queue-lock.js';

export interface Visitor {
  joinToken?: string;
  deviceId?: string;
}

/** What customers see and do, without an account. Never returns names, phones, notes or answers. */
@Injectable()
export class PublicQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LiveService,
    private readonly line: LineService,
    private readonly joinSessions: JoinSessionService,
    private readonly alerts: AlertsService,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  /** The business page, for codes that don't lead to one queue. */
  async list(slug: string): Promise<{ business: PublicBusiness; queues: PublicQueueSummary[] }> {
    const business = await this.prisma.business.findUnique({
      where: { slug },
      include: { queues: { orderBy: { createdAt: 'asc' } } },
    });
    if (!business) throw notFound();
    const queues = await Promise.all(business.queues.map(({ id }) => this.summary(id)));
    return {
      business: toPublicBusiness(business),
      queues: queues.map(({ queue: _, ...summary }) => summary),
    };
  }

  async get(slug: string, queueId: string, visitor: Visitor): Promise<PublicQueue> {
    const exists = await this.prisma.queue.count({ where: { id: queueId, business: { slug } } });
    if (!exists) throw notFound();
    const [{ queue, ...summary }, services, session, mine] = await Promise.all([
      this.summary(queueId),
      this.prisma.service.findMany({
        where: { queueId, isActive: true },
        orderBy: { createdAt: 'asc' },
      }),
      this.joinSessions.read(visitor.joinToken),
      visitor.deviceId
        ? this.prisma.ticket.findFirst({
            where: { queueId, deviceId: visitor.deviceId, status: { in: [...IN_QUEUE] } },
          })
        : null,
    ]);
    const plan = effectivePlan(queue.business);
    const persons = hasFeature(plan, 'choosePerson')
      ? queue.counters.filter((counter) => counter.memberId)
      : [];
    return {
      ...summary,
      business: toPublicBusiness(queue.business),
      openingHours: queue.business.openingHours as OpeningHours | null,
      services: services.map(({ id, name, avgMinutes }) => ({
        id,
        name: name as LocalizedText,
        avgMinutes,
      })),
      persons: persons.map(({ id, label }) => ({ id, label })),
      phoneRequired: queue.phoneRequired,
      question: hasFeature(plan, 'question') ? (queue.question as LocalizedText | null) : null,
      canJoin: session?.businessId === queue.businessId,
      myTicket: mine?.publicToken ?? null,
    };
  }

  /** Joining needs a recent scan of a code of this business. */
  async join(queueId: string, input: z.infer<typeof joinSchema>, visitor: Visitor) {
    const queue = await this.prisma.queue.findUnique({ where: { id: queueId } });
    if (!queue) throw notFound();
    const session = await this.joinSessions.read(visitor.joinToken);
    if (session?.businessId !== queue.businessId) {
      throw new AppError(403, 'SCAN_FIRST', 'Scan the code first');
    }
    const { locale, ...ticket } = input;
    const options = { source: session.source, locale, deviceId: visitor.deviceId };
    try {
      const { publicToken } = await this.line.join(queueId, ticket, options);
      return { publicToken };
    } catch (error) {
      // Customers don't need to know about the shop's subscription
      if (error instanceof AppError && error.code === 'PLAN_LIMIT') {
        throw new AppError(409, 'QUEUE_DAY_FULL', 'No more tickets today');
      }
      throw error;
    }
  }

  async ticket(publicToken: string): Promise<TicketDetails> {
    const [ticket, view] = await Promise.all([
      this.prisma.ticket.findUnique({
        where: { publicToken },
        include: { service: true, queue: { include: { business: true } } },
      }),
      this.live.ticket(publicToken),
    ]);
    if (!ticket || !view) throw notFound();
    const { queue } = ticket;
    const plan = effectivePlan(queue.business);
    return {
      ticket: view,
      business: toPublicBusiness(queue.business),
      queueName: queue.name as LocalizedText,
      service: ticket.service.name as LocalizedText,
      waitingMessage: hasFeature(plan, 'waitingMessage')
        ? (queue.waitingMessage as LocalizedText | null)
        : null,
      canDelay: hasFeature(plan, 'delay'),
      pushKey: this.alerts.publicKey(plan),
      realtimeUrl: this.urls.realtime(),
    };
  }

  async subscribe(publicToken: string, input: z.infer<typeof pushSubscriptionSchema>) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { publicToken },
      include: { queue: { include: { business: true } } },
    });
    if (!ticket) throw notFound();
    await this.alerts.subscribe(ticket, effectivePlan(ticket.queue.business), input);
  }

  /** The secret link gives access to one ticket only. */
  async idOf(publicToken: string) {
    const ticket = await this.prisma.ticket.findUnique({ where: { publicToken } });
    if (!ticket) throw notFound();
    return ticket.id;
  }

  private async summary(queueId: string) {
    const { queue, waiting } = await this.live.line(queueId);
    const { business } = queue;
    const plan = effectivePlan(business);
    const usedToday = await this.prisma.ticket.count({
      where: { queue: { businessId: business.id }, serviceDate: serviceDate(business) },
    });
    let blocked: JoinBlock | null = null;
    if (queue.state !== 'OPEN') blocked = queue.state;
    else if (!hasRoom(plan, 'ticketsPerDay', usedToday)) blocked = 'DAY_FULL';
    else if (
      queue.maxSize !== null &&
      hasFeature(plan, 'maxSize') &&
      waiting.length >= queue.maxSize
    ) {
      blocked = 'FULL';
    }
    const line = waiting.map(({ service, preferredCounterId }) => ({
      minutes: service.avgMinutes,
      preferredCounterId,
    }));
    const next = estimateLine(
      [...line, { minutes: 0, preferredCounterId: null }],
      queue.counters.length,
    ).at(-1)!;
    return {
      queue,
      id: queue.id,
      name: queue.name as LocalizedText,
      blocked,
      waiting: waiting.length,
      waitMinutes: next.waitMinutes,
    };
  }
}

const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found');
