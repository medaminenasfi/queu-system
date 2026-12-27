import { Injectable } from '@nestjs/common';
import {
  effectivePlan,
  hasFeature,
  type Locale,
  type Platform,
  type TicketInput,
  type TicketSource,
  type transferSchema,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { CurrentMembership } from '../auth/auth.guard.js';
import { AppError } from '../common/app-error.js';
import { randomToken } from '../common/tokens.js';
import type { Branch, Business, Prisma, Queue, Ticket } from '../generated/prisma/client.js';
import { PlansService } from '../plans/plans.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AlertsService } from './alerts.service.js';
import { needsCheckIn, noShowDeadline } from './check-in.js';
import { ALMOST_AHEAD, LINE_ORDER, LiveService, serviceDate } from './live.service.js';
import { ACTIVE, IN_QUEUE, lockQueues, transaction } from './queue-lock.js';

type Db = Prisma.TransactionClient;
const DELAY_PLACES = 2;
type LockedQueue = Queue & { business: Business; branch: Branch };
export interface JoinOptions {
  source: TicketSource;
  locale?: Locale;
  deviceId?: string;
  platform?: Platform;
  now?: Date;
}

/**
 * The line. Every action locks its queue first, checks the current status, then changes it, so
 * actions on one queue happen one after the other and repeating one has no second effect.
 */
@Injectable()
export class LineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly live: LiveService,
    private readonly alerts: AlertsService,
    private readonly audit: AuditService,
  ) {}

  async join(queueId: string, input: TicketInput, options: JoinOptions): Promise<Ticket> {
    const { source, locale = 'fr', deviceId = null, platform = null, now = new Date() } = options;
    const ticket = await transaction(this.prisma, async (db) => {
      const found = await db.queue.findUnique({
        where: { id: queueId },
        include: { business: true, branch: true },
      });
      if (!found) throw notFound();
      const today = serviceDate(found, now);
      await this.plans.assertRoom(db, found.businessId, 'ticketsPerDay', (tx) =>
        tx.ticket.count({
          where: { queue: { businessId: found.businessId }, serviceDate: today },
        }),
      );
      const queue = await this.lock(db, queueId);
      const plan = effectivePlan(queue.business, now);
      const byStaff = source === 'STAFF';
      // Staff may still add someone standing at the desk during a pause
      if (queue.state === 'CLOSED' || (queue.state === 'PAUSED' && !byStaff)) {
        throw new AppError(409, `QUEUE_${queue.state}`, 'The queue takes no new customers');
      }
      if (queue.maxSize !== null && hasFeature(plan, 'maxSize')) {
        const waiting = await db.ticket.count({
          where: { queueId, status: 'WAITING', serviceDate: today },
        });
        if (waiting >= queue.maxSize) throw new AppError(409, 'QUEUE_FULL', 'The queue is full');
      }

      const service = await this.pickService(db, queueId, input.serviceId);
      const preferredCounterId = input.preferredCounterId;
      if (preferredCounterId) {
        const person = hasFeature(plan, 'choosePerson')
          ? await db.counter.findFirst({
              where: {
                id: preferredCounterId,
                isActive: true,
                memberId: { not: null },
                queues: { some: { id: queueId } },
              },
            })
          : null;
        if (!person) throw invalid('preferredCounterId');
      }
      if (queue.phoneRequired && !byStaff && !input.phone) throw invalid('phone', 'required');
      await this.refuseSecondTicket(db, queueId, deviceId, input.phone);

      const number = await this.nextNumber(db, queue, today);
      const ahead = await db.ticket.count({
        where: {
          queueId,
          status: 'WAITING',
          serviceDate: today,
          ...(preferredCounterId && {
            OR: [{ preferredCounterId: null }, { preferredCounterId }],
          }),
        },
      });
      return db.ticket.create({
        data: {
          // Joining a short line: they see it on the screen, an alert would only annoy
          almostNotifiedAt: ahead <= ALMOST_AHEAD ? now : null,
          queueId,
          serviceId: service.id,
          preferredCounterId,
          serviceDate: today,
          number,
          displayCode: `${queue.prefix}${number}`,
          source,
          sortKey: await this.clock(db),
          customerName: input.customerName,
          phone: input.phone,
          answer: queue.question && hasFeature(plan, 'question') ? (input.answer ?? null) : null,
          deviceId,
          platform,
          locale,
          publicToken: randomToken(),
          joinedAt: now,
        },
      });
    });
    await this.live.publish(queueId);
    return ticket;
  }

  /** Closes the counter's current ticket, then calls the next one. Null: nobody is waiting. */
  async callNext(queueId: string, counterId: string, memberId: string): Promise<Ticket | null> {
    const { next, closed } = await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      const closed = await this.freeCounter(db, queue, counterId);
      return { next: await this.takeNext(db, queue, counterId, memberId), closed };
    });
    if (next) this.alerts.called(next);
    await this.publish(queueId, [next, closed]);
    return next;
  }

  arrived(ticketId: string, memberId: string) {
    return this.change(ticketId, 'SERVING', ['CALLED'], (ticket) => ({
      startedAt: new Date(),
      handledById: ticket.handledById ?? memberId,
    }));
  }

  served(ticketId: string) {
    return this.change(ticketId, 'SERVED', ACTIVE, () => ({ finishedAt: new Date() }));
  }

  noShow(ticketId: string, memberId: string) {
    return this.change(ticketId, 'NO_SHOW', ['CALLED'], (ticket) => ({
      finishedAt: new Date(),
      handledById: ticket.handledById ?? memberId,
    }));
  }

  /** Notes are for staff only: customers never see them. */
  async note(ticketId: string, note: string | null) {
    const { queueId } = await this.find(ticketId);
    await transaction(this.prisma, async (db) => {
      const { business } = await this.lock(db, queueId);
      if (note && !hasFeature(effectivePlan(business), 'notes')) {
        throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature: 'notes' });
      }
      await db.ticket.update({ where: { id: ticketId }, data: { note } });
    });
    await this.live.publish(queueId);
  }

  cancel(ticketId: string) {
    return this.change(ticketId, 'CANCELLED', ['WAITING', 'CALLED'], () => ({
      finishedAt: new Date(),
    }));
  }

  /** The customer answered the call: staff see it, and the timer gets the same time again, once. */
  async coming(ticketId: string) {
    const { queueId } = await this.find(ticketId);
    const isNew = await transaction(this.prisma, async (db) => {
      await this.lock(db, queueId);
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      if (current.status !== 'CALLED') throw badStatus(current);
      if (current.comingAt) return false;
      await db.ticket.update({ where: { id: ticketId }, data: { comingAt: new Date() } });
      return true;
    });
    if (isNew) await this.publish(queueId, [await this.find(ticketId)]);
  }

  /** Someone who joined online is at the door. The normal no-show time starts now. */
  async checkIn(ticketId: string) {
    const { queueId } = await this.find(ticketId);
    const ticket = await transaction(this.prisma, async (db) => {
      await this.lock(db, queueId);
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      if (!needsCheckIn(current)) return null;
      if (!['WAITING', 'CALLED'].includes(current.status)) throw badStatus(current);
      return db.ticket.update({ where: { id: ticketId }, data: { checkedInAt: new Date() } });
    });
    if (ticket) await this.publish(queueId, [ticket]);
  }

  /**
   * Sends someone to another service or counter: reception, then the blood test. They keep their
   * order of arrival, so they go before people who came later. Another queue gives a new number.
   */
  async transfer(
    member: CurrentMembership,
    ticketId: string,
    { serviceId, counterId }: z.infer<typeof transferSchema>,
  ): Promise<Ticket> {
    const { queueId } = await this.find(ticketId);
    const { businessId, id: memberId } = member;
    const target = await this.prisma.service.findFirst({
      where: { id: serviceId, isActive: true, queue: { businessId } },
    });
    if (!target) throw invalid('serviceId');
    const { before, ticket } = await transaction(this.prisma, async (db) => {
      await lockQueues(db, [queueId, target.queueId]);
      const queue = await this.lock(db, target.queueId);
      if (!hasFeature(effectivePlan(queue.business), 'transfer')) {
        const details = { feature: 'transfer' };
        throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', details);
      }
      const before = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      const isWaiting = before.status === 'WAITING';
      if (before.queueId !== queueId || !(isWaiting || isActive(before))) throw badStatus(before);
      if (counterId) {
        const where = { id: counterId, isActive: true, queues: { some: { id: queue.id } } };
        if ((await db.counter.count({ where })) === 0) throw invalid('counterId');
      }
      const isNewQueue = queue.id !== queueId;
      if (isNewQueue && queue.state === 'CLOSED') {
        throw new AppError(409, 'QUEUE_CLOSED', 'The queue takes no new customers');
      }
      const today = serviceDate(queue);
      if (isNewQueue) await this.refuseSecondTicket(db, queue.id, before.deviceId, before.phone);
      const number = isNewQueue ? await this.nextNumber(db, queue, today) : before.number;
      // A counter shared by two queues may have just closed this ticket
      const [ticket] = await db.ticket.updateManyAndReturn({
        where: { id: ticketId, status: before.status },
        data: {
          status: 'WAITING',
          queueId: queue.id,
          serviceId,
          preferredCounterId: counterId,
          ...(isNewQueue && {
            number,
            displayCode: `${queue.prefix}${number}`,
            serviceDate: today,
          }),
          counterId: null,
          handledById: null,
          calledAt: null,
          comingAt: null,
          startedAt: null,
          almostNotifiedAt: null,
          // They were with someone until now: a new wait starts
          ...(!isWaiting && {
            joinedAt: new Date(),
            checkedInAt: before.checkedInAt ?? new Date(),
          }),
        },
      });
      if (!ticket) throw badStatus(before);
      const data = { memberId, from: queueId, to: queue.id };
      await this.audit.log(
        { action: 'ticket.transferred', businessId, targetId: ticketId, data },
        db,
      );
      return { before, ticket };
    });
    // The first queue, its counter, then the new queue
    await this.publish(queueId, [before]);
    await this.publish(ticket.queueId, [ticket]);
    return ticket;
  }

  /** "I need more time": lets the next two people go first. */
  async delay(ticketId: string) {
    const { queueId } = await this.find(ticketId);
    await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      if (current.status !== 'WAITING') throw badStatus(current);
      if (!hasFeature(effectivePlan(queue.business), 'delay')) {
        throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature: 'delay' });
      }
      const line = await db.ticket.findMany({
        where: { queueId, status: 'WAITING', serviceDate: current.serviceDate },
        orderBy: [...LINE_ORDER],
      });
      const index = line.findIndex((ticket) => ticket.id === ticketId);
      const target = Math.min(index + DELAY_PLACES, line.length - 1);
      if (target === index) throw new AppError(409, 'LAST_IN_LINE', 'Nobody is behind');
      await this.placeAfter(db, ticketId, line[target]!, line[target + 1]);
    });
    await this.publish(queueId, []);
  }

  /** Goes before everyone without priority. Recorded, because the others will ask why. */
  setPriority(member: CurrentMembership, ticketId: string, isPriority: boolean) {
    const action = isPriority ? 'ticket.priority' : 'ticket.priority-removed';
    return this.reorder(member, ticketId, action, async (db) => {
      const priority = isPriority ? 1 : 0;
      await db.ticket.update({ where: { id: ticketId }, data: { priority } });
    });
  }

  /** Puts a ticket just after another one, or first. */
  move(member: CurrentMembership, ticketId: string, afterId: string | null) {
    return this.reorder(member, ticketId, 'ticket.moved', async (db, line) => {
      const others = line.filter(({ id }) => id !== ticketId);
      const index = others.findIndex(({ id }) => id === afterId);
      // The person was called while the finger was still moving
      if (afterId !== null && index < 0) throw new AppError(409, 'BAD_STATUS', 'The line changed');
      const [before, after] = [others[index], others[index + 1]];
      if (before) return this.placeAfter(db, ticketId, before, after);
      if (!after) return;
      const { priority, sortKey } = after;
      const data = { priority, sortKey: sortKey.minus(1) };
      await db.ticket.update({ where: { id: ticketId }, data });
    });
  }

  private async reorder(
    member: CurrentMembership,
    ticketId: string,
    action: string,
    work: (db: Db, line: Ticket[]) => Promise<void>,
  ) {
    const { queueId } = await this.find(ticketId);
    await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      if (!hasFeature(effectivePlan(queue.business), 'priority')) {
        const details = { feature: 'priority' };
        throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', details);
      }
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      if (current.status !== 'WAITING') throw badStatus(current);
      const line = await db.ticket.findMany({
        where: { queueId, status: 'WAITING', serviceDate: current.serviceDate },
        orderBy: [...LINE_ORDER],
      });
      await work(db, line);
      const { businessId, id: memberId } = member;
      await this.audit.log({ action, businessId, targetId: ticketId, data: { memberId } }, db);
    });
    await this.publish(queueId, []);
  }

  /** Rings again, or brings back someone who missed their turn. */
  async recall(ticketId: string, counterId: string, memberId: string): Promise<Ticket> {
    const { queueId } = await this.find(ticketId);
    const { ticket, closed } = await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      const data = { calledAt: new Date(), comingAt: null, handledById: memberId };
      if (current.status === 'CALLED') {
        const ticket = await db.ticket.update({ where: { id: ticketId }, data });
        return { ticket, closed: null };
      }
      const isToday = current.serviceDate.getTime() === serviceDate(queue).getTime();
      if (current.status !== 'NO_SHOW' || !isToday) throw badStatus(current);
      await this.refuseSecondTicket(db, queueId, current.deviceId, current.phone);
      const closed = await this.freeCounter(db, queue, counterId);
      const ticket = await db.ticket.update({
        where: { id: ticketId },
        data: { ...data, status: 'CALLED', counterId, finishedAt: null },
      });
      return { ticket, closed };
    });
    this.alerts.called(ticket);
    await this.publish(queueId, [ticket, closed]);
    return ticket;
  }

  /**
   * The no-show timer. Does nothing if the customer arrived or got more time. The next customer is
   * called automatically once; if that one doesn't come either, staff must press the button.
   */
  async expireCall(ticketId: string, now = new Date()): Promise<boolean> {
    const { queueId } = await this.find(ticketId);
    const changed = await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      const ticket = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      const deadline = noShowDeadline(ticket, queue);
      if (ticket.status !== 'CALLED' || !deadline || deadline > now) return null;
      await db.ticket.update({
        where: { id: ticketId },
        data: { status: 'NO_SHOW', finishedAt: now },
      });
      const calledByStaff = ticket.handledById !== null;
      const next =
        queue.autoCallNext && calledByStaff && ticket.counterId
          ? await this.takeNext(db, queue, ticket.counterId, null, now)
          : null;
      return [ticket, next];
    });
    if (changed?.[1]) this.alerts.called(changed[1]);
    if (changed) await this.publish(queueId, changed);
    return changed !== null;
  }

  /** People still waiting when the day ends are not no-shows. */
  async expireDay(queueId: string, now = new Date()) {
    const expired = await transaction(this.prisma, async (db) => {
      const queue = await this.lock(db, queueId);
      return db.ticket.updateManyAndReturn({
        where: {
          queueId,
          status: 'WAITING',
          serviceDate: { lt: serviceDate(queue, now) },
        },
        data: { status: 'EXPIRED', finishedAt: now },
      });
    });
    if (expired.length > 0) await this.publish(queueId, expired);
    return expired.length;
  }

  private async change(
    ticketId: string,
    to: Ticket['status'],
    from: readonly Ticket['status'][],
    data: (ticket: Ticket) => Prisma.TicketUncheckedUpdateInput,
  ): Promise<Ticket> {
    const { queueId } = await this.find(ticketId);
    const { ticket, isNew } = await transaction(this.prisma, async (db) => {
      await this.lock(db, queueId);
      const current = await db.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      if (current.status === to) return { ticket: current, isNew: false };
      if (!from.includes(current.status)) throw badStatus(current);
      // The condition matters: a counter shared by two queues may have just closed this ticket
      const [ticket] = await db.ticket.updateManyAndReturn({
        where: { id: ticketId, status: current.status },
        data: { ...data(current), status: to },
      });
      if (!ticket) throw badStatus(current);
      return { ticket, isNew: true };
    });
    if (isNew) await this.publish(queueId, [ticket]);
    return ticket;
  }

  private async lock(db: Db, queueId: string): Promise<LockedQueue> {
    await lockQueues(db, [queueId]);
    const queue = await db.queue.findUnique({
      where: { id: queueId },
      include: { business: true, branch: true },
    });
    if (!queue) throw notFound();
    return queue;
  }

  /** The person being served is finished. Someone who was called must be settled by staff. */
  private async freeCounter(db: Db, queue: Queue, counterId: string): Promise<Ticket | null> {
    await db.$queryRaw`SELECT id FROM "Counter" WHERE id = ${counterId} FOR UPDATE`;
    const counter = await db.counter.findFirst({
      where: { id: counterId, isActive: true, queues: { some: { id: queue.id } } },
    });
    if (!counter) throw invalid('counterId');
    const current = await db.ticket.findFirst({
      where: { counterId, status: { in: [...ACTIVE] } },
    });
    if (current?.status === 'CALLED') {
      throw new AppError(409, 'COUNTER_BUSY', 'Did this customer arrive?', {
        ticketId: current.id,
        code: current.displayCode,
      });
    }
    if (!current) return null;
    return db.ticket.update({
      where: { id: current.id },
      data: { status: 'SERVED', finishedAt: new Date() },
    });
  }

  private async takeNext(
    db: Db,
    queue: LockedQueue,
    counterId: string,
    memberId: string | null,
    now = new Date(),
  ): Promise<Ticket | null> {
    const next = await db.ticket.findFirst({
      where: {
        queueId: queue.id,
        status: 'WAITING',
        serviceDate: serviceDate(queue, now),
        OR: [{ preferredCounterId: null }, { preferredCounterId: counterId }],
      },
      orderBy: [...LINE_ORDER],
    });
    if (!next) return null;
    return db.ticket.update({
      where: { id: next.id },
      data: { status: 'CALLED', calledAt: now, counterId, handledById: memberId },
    });
  }

  /** The queue must be locked. */
  private async nextNumber(db: Db, queue: Queue, today: Date) {
    const isNewDay = queue.counterDate?.getTime() !== today.getTime();
    const number = (isNewDay ? 0 : queue.dailyCounter) + 1;
    await db.queue.update({
      where: { id: queue.id },
      data: { dailyCounter: number, counterDate: today },
    });
    return number;
  }

  private async pickService(db: Db, queueId: string, serviceId: string | null) {
    const services = await db.service.findMany({
      where: { queueId, isActive: true, ...(serviceId && { id: serviceId }) },
      take: 2,
    });
    // Without a choice, only one possible service is acceptable
    if (services.length !== 1) throw invalid('serviceId', 'required');
    return services[0]!;
  }

  private async refuseSecondTicket(
    db: Db,
    queueId: string,
    deviceId: string | null,
    phone: string | null,
  ) {
    const same = [...(deviceId ? [{ deviceId }] : []), ...(phone ? [{ phone }] : [])];
    if (same.length === 0) return;
    const count = await db.ticket.count({
      where: { queueId, status: { in: [...IN_QUEUE] }, OR: same },
    });
    if (count > 0) throw new AppError(409, 'ALREADY_IN_QUEUE', 'Already has an active ticket');
  }

  /** Moves a ticket just after `before`, and in front of `after` when they share a priority. */
  private async placeAfter(db: Db, ticketId: string, before: Ticket, after?: Ticket) {
    const { priority } = before;
    const sortKey =
      after?.priority === priority
        ? before.sortKey.plus(after.sortKey).div(2)
        : before.sortKey.plus(1);
    await db.ticket.update({ where: { id: ticketId }, data: { priority, sortKey } });
  }

  /** The database clock, in milliseconds: the same for every API process. */
  private async clock(db: Db): Promise<string> {
    const [row] = await db.$queryRaw<{ ms: string }[]>`
      SELECT (extract(epoch FROM clock_timestamp()) * 1000)::text AS ms`;
    return row!.ms;
  }

  private async find(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw notFound();
    return ticket;
  }

  /** A counter may serve several queues: their screens show it too. */
  private async publish(queueId: string, tickets: (Ticket | null)[]) {
    const changed = tickets.filter((ticket) => ticket !== null);
    const counters = changed.flatMap((ticket) => ticket.counterId ?? []);
    const linked = await this.prisma.queue.findMany({
      where: { counters: { some: { id: { in: counters } } } },
      select: { id: true },
    });
    const queues = new Set([
      queueId,
      ...changed.map((ticket) => ticket.queueId),
      ...linked.map(({ id }) => id),
    ]);
    for (const id of queues) {
      const own = changed.filter((ticket) => ticket.queueId === id).map((ticket) => ticket.id);
      await this.live.publish(id, own);
    }
  }
}

const isActive = ({ status }: Ticket) => status === 'CALLED' || status === 'SERVING';
const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found');
const invalid = (field: string, message = 'invalid') =>
  new AppError(400, 'VALIDATION', 'Invalid input', { fields: { [field]: message } });
const badStatus = (ticket: Ticket) =>
  new AppError(409, 'BAD_STATUS', 'Not possible in the current status', {
    status: ticket.status,
  });
