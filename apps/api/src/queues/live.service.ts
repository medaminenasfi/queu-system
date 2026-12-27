import { Injectable, Logger } from '@nestjs/common';
import {
  DISPLAY_NEXT,
  type DisplayState,
  effectivePlan,
  hasFeature,
  type LiveQueue,
  type Locale,
  type LocalizedText,
  type OpeningHours,
  PLAN_LIMITS,
  serviceDateOf,
  type StaffTicket,
  type TicketView,
} from '@dowr/shared';
import type { Branch, Business, Queue, Service, Ticket } from '../generated/prisma/client.js';
import { toPublicBusiness } from '../entry-points/entry-points.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import { AlertsService } from './alerts.service.js';
import { needsCheckIn, noShowDeadline } from './check-in.js';
import { estimateLine, realMinutes } from './estimate.js';
import { ACTIVE } from './queue-lock.js';

type FullTicket = Ticket & { service: Service; queue: Queue };
const FULL = { service: true, queue: true } as const;
/** Alert when this many people or fewer are left ahead. */
export const ALMOST_AHEAD = 2;
export const LINE_ORDER = [{ priority: 'desc' }, { sortKey: 'asc' }, { number: 'asc' }] as const;

/** Someone who joined online is told to leave when the wait gets this short, in minutes. */
const LEAVE_MINUTES = 20;

interface Place {
  business: Business;
  branch: Branch;
}
/** A branch may have its own opening hours. */
export const hoursOf = ({ business, branch }: Place) =>
  (branch.openingHours ?? business.openingHours) as OpeningHours | null;
export const serviceDate = (place: Place, now = new Date()) =>
  serviceDateOf(now, place.business.timezone, hoursOf(place));

/** Reads the state of a queue, and sends it to everyone who is watching. */
@Injectable()
export class LiveService {
  private readonly logger = new Logger('Live');
  private readonly pending = new Map<string, Set<string>>();
  private readonly running = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly alerts: AlertsService,
  ) {
    realtime.registerRoom('queue', async (user, id) => {
      if (!user) return false;
      const where = { id, business: { members: { some: { userId: user.id } } } };
      return (await prisma.queue.count({ where })) > 0;
    });
    // The room name is the secret link itself: only its holder can join
    realtime.registerRoom(
      'ticket',
      async (_user, publicToken) => (await prisma.ticket.count({ where: { publicToken } })) > 0,
    );
    // The same idea: the name can't be guessed, and changes when the TV link is replaced
    realtime.registerRoom(
      'display',
      async (_user, displayKeyHash) =>
        (await prisma.queue.count({ where: { displayKeyHash } })) > 0,
    );
  }

  async queue(id: string, now = new Date()): Promise<LiveQueue> {
    const { queue, waiting, estimates } = await this.line(id, now);
    const today = { queueId: id, serviceDate: serviceDate(queue, now) };
    const counterIds = queue.counters.map((counter) => counter.id);
    const [active, latest, noShows, servedToday, ticketsToday] = await Promise.all([
      // A counter that serves several queues may be busy with another one
      this.prisma.ticket.findMany({
        where: { counterId: { in: counterIds }, status: { in: [...ACTIVE] } },
        include: FULL,
      }),
      this.prisma.ticket.findMany({
        where: { counterId: { in: counterIds }, serviceDate: today.serviceDate },
        distinct: ['counterId'],
        orderBy: [{ counterId: 'asc' }, { calledAt: 'desc' }],
      }),
      this.prisma.ticket.findMany({
        where: { ...today, status: 'NO_SHOW' },
        orderBy: { finishedAt: 'desc' },
        take: 20,
        include: FULL,
      }),
      this.prisma.ticket.count({ where: { ...today, status: 'SERVED' } }),
      this.prisma.ticket.count({
        where: { queue: { businessId: queue.businessId }, serviceDate: today.serviceDate },
      }),
    ]);

    return {
      id,
      name: queue.name as LocalizedText,
      state: queue.state,
      now: new Date().toISOString(),
      canWriteNotes: hasFeature(effectivePlan(queue.business, now), 'notes'),
      canReorder: hasFeature(effectivePlan(queue.business, now), 'priority'),
      canTransfer: hasFeature(effectivePlan(queue.business, now), 'transfer'),
      ticketsToday,
      ticketLimit: PLAN_LIMITS[effectivePlan(queue.business, now)].ticketsPerDay,
      servedToday,
      counters: queue.counters.map((counter) => {
        const current = active.find((ticket) => ticket.counterId === counter.id);
        const last = latest.find((ticket) => ticket.counterId === counter.id);
        return {
          id: counter.id,
          label: counter.label,
          current: current ? toStaffTicket(current) : null,
          // Two no-shows in a row: automatic calls have stopped
          needsAttention: !current && last?.status === 'NO_SHOW' && last.handledById === null,
        };
      }),
      waiting: waiting.map((ticket, index) => ({
        ...toStaffTicket(ticket),
        waitMinutes: estimates[index]!.waitMinutes,
      })),
      noShows: noShows.map(toStaffTicket),
    };
  }

  /** Copies safe fields one by one, so a new staff field can never appear on a TV. */
  async display(id: string, live?: LiveQueue): Promise<DisplayState> {
    const { name, state, counters, waiting } = live ?? (await this.queue(id));
    const { business, voices } = await this.prisma.queue.findUniqueOrThrow({
      where: { id },
      include: { business: { include: { slides: { orderBy: { createdAt: 'asc' } } } } },
    });
    return {
      business: toPublicBusiness(business),
      name,
      state,
      counters: counters.map(({ id, label, current }) => ({
        id,
        label,
        code: current?.code ?? null,
        calledAt: current?.calledAt ?? null,
      })),
      next: waiting.slice(0, DISPLAY_NEXT).map(({ code }) => code),
      waiting: waiting.length,
      voices: voices as Locale[],
      slides: business.slides.map(({ url }) => url),
    };
  }

  async ticket(publicToken: string): Promise<TicketView | null> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { publicToken },
      include: { counter: true },
    });
    if (!ticket) return null;
    const { waiting, estimates } = await this.line(ticket.queueId);
    const index = waiting.findIndex((item) => item.id === ticket.id);
    return toView(ticket, ticket.counter?.label ?? null, estimates[index]);
  }

  /**
   * Call after the transaction. One update per queue at a time, each reading the latest state, so
   * an old state never arrives after a newer one.
   */
  async publish(queueId: string, changedTickets: string[] = []) {
    const changed = this.pending.get(queueId) ?? new Set();
    changedTickets.forEach((id) => changed.add(id));
    this.pending.set(queueId, changed);
    if (this.running.has(queueId)) return;
    this.running.add(queueId);
    try {
      for (let next; (next = this.pending.get(queueId));) {
        this.pending.delete(queueId);
        await this.send(queueId, [...next]);
      }
    } catch (error) {
      // The action itself succeeded: screens catch up with the next update
      this.logger.error(`Update of queue ${queueId} failed: ${(error as Error).message}`);
    } finally {
      this.running.delete(queueId);
    }
  }

  private async send(queueId: string, changedIds: string[]) {
    const live = await this.queue(queueId);
    this.realtime.emit(`queue:${queueId}`, 'queue:updated', live);
    const { queue, waiting, estimates } = await this.line(queueId);
    if (queue.displayKeyHash && hasFeature(effectivePlan(queue.business), 'display')) {
      const isCall = live.counters.some(
        ({ current }) => current?.status === 'CALLED' && changedIds.includes(current.id),
      );
      const event = isCall ? 'display:called' : 'display:updated';
      const state = await this.display(queueId, live);
      this.realtime.emit(`display:${queue.displayKeyHash}`, event, state);
    }
    const mayAlert = hasFeature(effectivePlan(queue.business), 'push');
    for (const [index, ticket] of waiting.entries()) {
      const view = toView(ticket, null, estimates[index]);
      const room = `ticket:${ticket.publicToken}`;
      this.realtime.emit(room, 'ticket:position', view);
      const isClose =
        view.ahead <= ALMOST_AHEAD || (view.needsCheckIn && view.waitMinutes <= LEAVE_MINUTES);
      if (mayAlert && isClose && !ticket.almostNotifiedAt && (await this.alerts.almost(ticket))) {
        this.realtime.emit(room, 'ticket:almost', view);
      }
    }
    const changed = await this.prisma.ticket.findMany({
      where: { id: { in: changedIds }, status: { not: 'WAITING' } },
      include: { counter: true },
    });
    for (const ticket of changed) {
      const event = ticket.status === 'CALLED' ? 'ticket:called' : 'ticket:status';
      const view = toView(ticket, ticket.counter?.label ?? null);
      this.realtime.emit(`ticket:${ticket.publicToken}`, event, view);
    }
  }

  /** The people waiting, in order, each with an estimate. */
  async line(queueId: string, now = new Date()) {
    const queue = await this.prisma.queue.findUniqueOrThrow({
      where: { id: queueId },
      include: {
        business: true,
        branch: true,
        counters: { where: { isActive: true }, orderBy: { createdAt: 'asc' } },
      },
    });
    const waiting = await this.prisma.ticket.findMany({
      where: { queueId, status: 'WAITING', serviceDate: serviceDate(queue, now) },
      orderBy: [...LINE_ORDER],
      include: FULL,
    });
    const minutes = await this.serviceMinutes(waiting.map(({ service }) => service));
    const line = waiting.map(({ serviceId, preferredCounterId }) => ({
      minutes: minutes.get(serviceId)!,
      preferredCounterId,
    }));
    return { queue, waiting, line, estimates: estimateLine(line, queue.counters.length) };
  }

  private async serviceMinutes(all: Service[]) {
    const services = [...new Map(all.map((service) => [service.id, service])).values()];
    if (services.length === 0) return new Map<string, number>();
    const rows = await this.prisma.$queryRaw<{ id: string; minutes: number }[]>`
      SELECT s.id, last.minutes FROM "Service" s CROSS JOIN LATERAL (
        SELECT (extract(epoch FROM t."finishedAt" - coalesce(t."startedAt", t."calledAt")) / 60)::float8
          AS minutes
        FROM "Ticket" t
        WHERE t."serviceId" = s.id AND t.status = 'SERVED' AND t."calledAt" IS NOT NULL
        ORDER BY t."finishedAt" DESC NULLS LAST LIMIT 10
      ) last
      WHERE s.id = ANY(${services.map(({ id }) => id)}) AND last.minutes IS NOT NULL`;
    return new Map(
      services.map(({ id, avgMinutes }) => {
        const recent = rows.filter((row) => row.id === id).map((row) => row.minutes);
        return [id, realMinutes({ avgMinutes, recent })];
      }),
    );
  }
}

export function toStaffTicket(ticket: FullTicket): StaffTicket {
  const called = ticket.status === 'CALLED';
  return {
    id: ticket.id,
    code: ticket.displayCode,
    status: ticket.status,
    source: ticket.source,
    service: ticket.service.name as LocalizedText,
    customerName: ticket.customerName,
    phone: ticket.phone,
    answer: ticket.answer,
    note: ticket.note,
    preferredCounterId: ticket.preferredCounterId,
    isPriority: ticket.priority > 0,
    needsCheckIn: needsCheckIn(ticket),
    joinedAt: ticket.joinedAt.toISOString(),
    calledAt: ticket.calledAt?.toISOString() ?? null,
    comingAt: ticket.comingAt?.toISOString() ?? null,
    startedAt: ticket.startedAt?.toISOString() ?? null,
    noShowAt: called ? (noShowDeadline(ticket, ticket.queue)?.toISOString() ?? null) : null,
  };
}

function toView(
  ticket: Ticket,
  counter: string | null,
  estimate = { ahead: 0, waitMinutes: 0 },
): TicketView {
  return {
    code: ticket.displayCode,
    serviceId: ticket.serviceId,
    status: ticket.status,
    ...estimate,
    counter,
    calledAt: ticket.calledAt?.toISOString() ?? null,
    comingAt: ticket.comingAt?.toISOString() ?? null,
    needsCheckIn: needsCheckIn(ticket),
  };
}
