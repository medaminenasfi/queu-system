import { Inject, Injectable } from '@nestjs/common';
import {
  effectivePlan,
  type feedbackSchema,
  hasFeature,
  hasRoom,
  isNear,
  type JoinBlock,
  type joinSchema,
  type LocalizedText,
  type Platform,
  type PublicBusiness,
  type PublicQueue,
  type PublicQueueSummary,
  type pushSubscriptionSchema,
  type TicketDetails,
  type TicketSource,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { isUniqueViolation } from '../auth/auth.service.js';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { toPublicBusiness } from '../entry-points/entry-points.service.js';
import { JoinSessionService } from '../entry-points/join-session.service.js';
import type { Branch, Business, Queue } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { needsCheckIn } from './check-in.js';
import { estimateLine } from './estimate.js';
import { AlertsService } from './alerts.service.js';
import { LineService } from './line.service.js';
import { hoursOf, LiveService, serviceDate } from './live.service.js';
import { IN_QUEUE } from './queue-lock.js';

export interface Visitor {
  joinToken?: string;
  deviceId?: string;
  platform?: Platform;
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
    const isHere = session?.businessId === queue.businessId;
    const persons = hasFeature(plan, 'choosePerson')
      ? queue.counters.filter((counter) => counter.memberId)
      : [];
    return {
      ...summary,
      business: toPublicBusiness(queue.business),
      openingHours: hoursOf(queue),
      services: services.map(({ id, name, avgMinutes }) => ({
        id,
        name: name as LocalizedText,
        avgMinutes,
      })),
      persons: persons.map(({ id, label }) => ({ id, label })),
      phoneRequired: queue.phoneRequired,
      messages: this.alerts.channels(queue)[0] ?? null,
      question: hasFeature(plan, 'question') ? (queue.question as LocalizedText | null) : null,
      canJoin: isHere || takesRemote(queue),
      checkInMin: !isHere && takesRemote(queue) ? queue.checkInMin : null,
      needsLocation: isHere && checkedPlace(queue) !== null,
      myTicket: mine?.publicToken ?? null,
      canCheckIn: isHere && mine !== null && needsCheckIn(mine),
    };
  }

  /** Joining needs a recent scan of a code of this business, or a queue open to online customers. */
  async join(queueId: string, input: z.infer<typeof joinSchema>, visitor: Visitor) {
    const queue = await this.prisma.queue.findUnique({
      where: { id: queueId },
      include: { business: true, branch: true },
    });
    if (!queue) throw notFound();
    const session = await this.joinSessions.read(visitor.joinToken);
    const isHere = session?.businessId === queue.businessId;
    if (!isHere && !takesRemote(queue)) {
      throw new AppError(403, 'SCAN_FIRST', 'Scan the code first');
    }
    const { locale, location, ...ticket } = input;
    const place = checkedPlace(queue);
    if (isHere && place) {
      if (!location) throw new AppError(403, 'LOCATION_REQUIRED', 'Share your location');
      if (!isNear(place, location, place.maxDistance)) {
        throw new AppError(403, 'TOO_FAR', 'Too far from the business');
      }
    }
    const { deviceId, platform } = visitor;
    const source: TicketSource = isHere ? session.source : 'REMOTE';
    const options = { source, locale, deviceId, platform };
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
        include: { service: true, feedback: true, queue: { include: { business: true } } },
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
      messages: (ticket.phone && this.alerts.channels(queue)[0]) || null,
      checkInMin: queue.checkInMin,
      thanks: hasFeature(plan, 'thanks')
        ? {
            reviewUrl: queue.business.googleReviewUrl,
            feedbackSent: ticket.feedback !== null,
          }
        : null,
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

  /** Every served customer may write, happy or not. Once per visit. */
  async feedback(publicToken: string, input: z.infer<typeof feedbackSchema>) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { publicToken },
      include: { queue: { include: { business: true } } },
    });
    if (!ticket) throw notFound();
    if (!hasFeature(effectivePlan(ticket.queue.business), 'thanks')) {
      throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature: 'thanks' });
    }
    if (ticket.status !== 'SERVED') throw new AppError(409, 'BAD_STATUS', 'Not served yet');
    try {
      await this.prisma.feedback.create({ data: { ticketId: ticket.id, ...input } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new AppError(409, 'ALREADY_SENT', 'Feedback was already sent');
    }
  }

  /** Scanning the code at the door, after joining online. */
  async checkIn(publicToken: string, visitor: Visitor) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { publicToken },
      include: { queue: true },
    });
    if (!ticket) throw notFound();
    const session = await this.joinSessions.read(visitor.joinToken);
    if (session?.businessId !== ticket.queue.businessId) {
      throw new AppError(403, 'SCAN_FIRST', 'Scan the code first');
    }
    await this.line.checkIn(ticket.id);
  }

  /** The secret link gives access to one ticket only. */
  async idOf(publicToken: string) {
    const ticket = await this.prisma.ticket.findUnique({ where: { publicToken } });
    if (!ticket) throw notFound();
    return ticket.id;
  }

  private async summary(queueId: string) {
    const { queue, waiting, line } = await this.live.line(queueId);
    const { business } = queue;
    const plan = effectivePlan(business);
    const usedToday = await this.prisma.ticket.count({
      where: { queue: { businessId: business.id }, serviceDate: serviceDate(queue) },
    });
    const branches = await this.prisma.branch.count({ where: { businessId: business.id } });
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
      branch:
        branches > 1
          ? { id: queue.branch.id, name: queue.branch.name, address: queue.branch.address }
          : null,
    };
  }
}

type Place = Queue & { business: Business; branch: Branch };
const takesRemote = (queue: Queue & { business: Business }) =>
  queue.allowRemote && hasFeature(effectivePlan(queue.business), 'remote');

/** Where customers must be to join, or null. Pointless when anyone may join online. */
function checkedPlace(queue: Place) {
  const { maxDistance, business } = queue;
  const { latitude, longitude } = queue.branch;
  const isOn = hasFeature(effectivePlan(business), 'location') && !takesRemote(queue);
  if (!isOn || maxDistance === null || latitude === null || longitude === null) return null;
  return { latitude, longitude, maxDistance };
}
const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found');
