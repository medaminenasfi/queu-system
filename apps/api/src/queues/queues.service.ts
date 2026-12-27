import { Inject, Injectable } from '@nestjs/common';
import {
  type CounterSettings,
  type createCounterSchema,
  type createQueueSchema,
  type createServiceSchema,
  effectivePlan,
  hasFeature,
  type Locale,
  type LocalizedText,
  type ProFeature,
  type QueueSettings,
  type QueueSetup,
  type QueueState,
  type updateCounterSchema,
  type updateQueueSchema,
  type updateServiceSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { CurrentMembership } from '../auth/auth.guard.js';
import { AppError } from '../common/app-error.js';
import { URLS } from '../config/config.tokens.js';
import { TargetRegistry } from '../entry-points/target-registry.js';
import { type Counter, Prisma, type Queue, type Service } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PlansService } from '../plans/plans.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LiveService } from './live.service.js';
import { ACTIVE, lockQueues, transaction } from './queue-lock.js';

type Db = Prisma.TransactionClient;
const WITH_LINKS = {
  services: { orderBy: { createdAt: 'asc' } },
  counters: { select: { id: true }, orderBy: { createdAt: 'asc' } },
} as const;

/** Queues, services and counters: everything a manager sets up. */
@Injectable()
export class QueuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly audit: AuditService,
    private readonly live: LiveService,
    private readonly notifications: NotificationsService,
    @Inject(URLS) private readonly urls: Urls,
    targets: TargetRegistry,
  ) {
    targets.register('QUEUE', async (businessId, id) => {
      return (await prisma.queue.count({ where: { id, businessId } })) > 0;
    });
  }

  async list(businessId: string): Promise<QueueSetup> {
    const orderBy = { createdAt: 'asc' } as const;
    const [{ slug }, queues, counters, branches] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
      this.prisma.queue.findMany({ where: { businessId }, orderBy, include: WITH_LINKS }),
      this.prisma.counter.findMany({
        where: { businessId },
        orderBy,
        include: { queues: { select: { id: true } } },
      }),
      this.prisma.branch.findMany({
        where: { businessId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true },
      }),
    ]);
    const channels = {
      sms: this.notifications.has('SMS'),
      whatsapp: this.notifications.has('WHATSAPP'),
    };
    return {
      queues: queues.map(toQueue),
      counters: counters.map(toCounter),
      branches,
      publicUrl: this.urls.business(slug),
      channels,
    };
  }

  /** A new queue is ready to use: it gets the counters of its branch, or a first one. */
  async create(member: CurrentMembership, input: z.infer<typeof createQueueSchema>) {
    const { businessId } = member;
    const queue = await transaction(this.prisma, async (db) => {
      await this.plans.assertRoom(db, businessId, 'queues', (tx) =>
        tx.queue.count({ where: { businessId } }),
      );
      await this.assertServices(db, businessId, input.services.length);
      const branch = await this.pickBranch(db, businessId, input.branchId);
      const counters = await db.counter.findMany({
        where: {
          businessId,
          isActive: true,
          // Not linked to any queue: free to use anywhere
          OR: [{ queues: { some: { branchId: branch.id } } }, { queues: { none: {} } }],
        },
      });
      if (counters.length === 0) await this.assertCounter(db, businessId);
      const queue = await db.queue.create({
        data: {
          businessId,
          branchId: branch.id,
          name: input.name,
          prefix: input.prefix,
          services: { create: input.services },
          counters:
            counters.length > 0
              ? { connect: counters.map(({ id }) => ({ id })) }
              : { create: { businessId, label: input.counterLabel } },
        },
        include: WITH_LINKS,
      });
      await this.log(db, member, 'queue.created', queue.id);
      return queue;
    });
    return toQueue(queue);
  }

  async update(
    member: CurrentMembership,
    id: string,
    input: z.infer<typeof updateQueueSchema>,
  ): Promise<QueueSettings> {
    const queue = await transaction(this.prisma, async (db) => {
      await lockQueues(db, [id]);
      const where = { id, businessId: member.businessId };
      const current = await db.queue.findUniqueOrThrow({ where, include: { business: true } });
      const paid = {
        maxSize: 'maxSize',
        question: 'question',
        waitingMessage: 'waitingMessage',
        autoClose: 'autoClose',
        smsAlmost: 'sms',
        smsCalled: 'sms',
        useWhatsapp: 'whatsapp',
        allowRemote: 'remote',
        maxDistance: 'location',
      } as const;
      for (const [key, feature] of Object.entries(paid) as [keyof typeof paid, ProFeature][]) {
        const value = input[key];
        const isNew = JSON.stringify(value) !== JSON.stringify(current[key]);
        if (value && isNew && !hasFeature(effectivePlan(current.business), feature)) {
          throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature });
        }
      }
      const branchId = input.branchId ?? current.branchId;
      const branch = await this.pickBranch(db, member.businessId, branchId);
      if (input.maxDistance && branch.latitude === null) {
        throw new AppError(409, 'NO_LOCATION', 'Set the location of the branch first');
      }
      const { question, waitingMessage, ...rest } = input;
      const queue = await db.queue.update({
        where,
        data: {
          ...rest,
          ...(question !== undefined && { question: question ?? Prisma.DbNull }),
          ...(waitingMessage !== undefined && {
            waitingMessage: waitingMessage ?? Prisma.DbNull,
          }),
        },
        include: WITH_LINKS,
      });
      await this.log(db, member, 'queue.updated', id);
      return queue;
    });
    await this.live.publish(id);
    return toQueue(queue);
  }

  async setState(member: CurrentMembership, id: string, state: QueueState) {
    await transaction(this.prisma, async (db) => {
      await lockQueues(db, [id]);
      if (state === 'OPEN') {
        const [services, counters] = [
          await db.service.count({ where: { queueId: id, isActive: true } }),
          await db.counter.count({ where: { isActive: true, queues: { some: { id } } } }),
        ];
        if (services === 0) throw new AppError(409, 'NO_SERVICE', 'Add a service first');
        if (counters === 0) throw new AppError(409, 'NO_COUNTER', 'Add a counter first');
      }
      await db.queue.update({
        where: { id, businessId: member.businessId },
        data: { state, ...(state !== 'CLOSED' && { openedAt: new Date() }) },
      });
      await this.log(db, member, `queue.${state.toLowerCase()}`, id);
    });
    await this.live.publish(id);
  }

  /** The daily closing. Does nothing if staff closed it, or opened it again, in the meantime. */
  async autoClose(id: string, openedAt: Date | null) {
    const { count } = await this.prisma.queue.updateMany({
      where: { id, openedAt, state: { not: 'CLOSED' } },
      data: { state: 'CLOSED' },
    });
    if (count > 0) await this.live.publish(id);
  }

  async addService(
    member: CurrentMembership,
    queueId: string,
    input: z.infer<typeof createServiceSchema>,
  ) {
    const service = await transaction(this.prisma, async (db) => {
      await this.assertServices(db, member.businessId, 1);
      return db.service.create({ data: { ...input, queueId } });
    });
    return toService(service);
  }

  async updateService(
    member: CurrentMembership,
    id: string,
    input: z.infer<typeof updateServiceSchema>,
  ) {
    const service = await transaction(this.prisma, async (db) => {
      const where = { id, queue: { businessId: member.businessId } };
      const current = await db.service.findUniqueOrThrow({ where });
      if (input.isActive && !current.isActive) {
        await this.assertServices(db, member.businessId, 1);
      }
      return db.service.update({ where, data: input });
    });
    await this.live.publish(service.queueId);
    return toService(service);
  }

  async addCounter(member: CurrentMembership, input: z.infer<typeof createCounterSchema>) {
    const { businessId } = member;
    const { queueIds, ...data } = input;
    const counter = await transaction(this.prisma, async (db) => {
      await this.assertCounter(db, businessId);
      await this.checkLinks(db, businessId, data.memberId, queueIds);
      return db.counter.create({
        data: { ...data, businessId, queues: { connect: queueIds.map((id) => ({ id })) } },
        include: { queues: { select: { id: true } } },
      });
    });
    await this.publishAll(queueIds);
    return toCounter(counter);
  }

  async updateCounter(
    member: CurrentMembership,
    id: string,
    input: z.infer<typeof updateCounterSchema>,
  ) {
    const { businessId } = member;
    const { queueIds, ...data } = input;
    const { counter, affected } = await transaction(this.prisma, async (db) => {
      const where = { id, businessId };
      const include = { queues: { select: { id: true } } } as const;
      const before = await db.counter.findUniqueOrThrow({ where, include });
      if (input.isActive && !before.isActive) await this.assertCounter(db, businessId);
      const linked = before.queues.map((queue) => queue.id);
      const affected = [...new Set([...linked, ...(queueIds ?? [])])];
      await lockQueues(db, affected);
      await db.$queryRaw`SELECT id FROM "Counter" WHERE id = ${id} FOR UPDATE`;
      await this.checkLinks(db, businessId, data.memberId ?? null, queueIds ?? []);

      const kept = input.isActive === false ? [] : (queueIds ?? linked);
      const left = linked.filter((queueId) => !kept.includes(queueId));
      if (left.length > 0) {
        const busy = await db.ticket.count({
          where: { counterId: id, status: { in: [...ACTIVE] } },
        });
        if (busy > 0) throw new AppError(409, 'COUNTER_IN_USE', 'Finish the current customer');
        // Customers who asked for this person accept anyone now, instead of waiting forever
        await db.ticket.updateMany({
          where: { preferredCounterId: id, queueId: { in: left }, status: 'WAITING' },
          data: { preferredCounterId: null },
        });
      }
      const counter = await db.counter.update({
        where,
        data: {
          ...data,
          ...(queueIds && { queues: { set: queueIds.map((queueId) => ({ id: queueId })) } }),
        },
        include,
      });
      return { counter, affected };
    });
    await this.publishAll(affected);
    return toCounter(counter);
  }

  private async pickBranch(db: Db, businessId: string, id?: string) {
    const branch = await db.branch.findFirst({
      where: { businessId, ...(id && { id }) },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (branch) return branch;
    throw new AppError(400, 'VALIDATION', 'Invalid input', { fields: { branchId: 'invalid' } });
  }

  private assertServices(db: Db, businessId: string, adding: number) {
    return this.plans.assertRoom(db, businessId, 'services', async (tx) => {
      const where = { isActive: true, queue: { businessId } };
      return (await tx.service.count({ where })) + adding - 1;
    });
  }

  private assertCounter(db: Db, businessId: string) {
    return this.plans.assertRoom(db, businessId, 'counters', (tx) =>
      tx.counter.count({ where: { businessId, isActive: true } }),
    );
  }

  private async checkLinks(
    db: Db,
    businessId: string,
    memberId: string | null,
    queueIds: string[],
  ) {
    const queues = await db.queue.count({ where: { businessId, id: { in: queueIds } } });
    const person =
      memberId === null || (await db.member.count({ where: { businessId, id: memberId } }));
    if (queues !== new Set(queueIds).size || !person) {
      const field = person ? 'queueIds' : 'memberId';
      throw new AppError(400, 'VALIDATION', 'Invalid input', { fields: { [field]: 'invalid' } });
    }
  }

  private async publishAll(queueIds: string[]) {
    for (const id of queueIds) await this.live.publish(id);
  }

  private log(db: Db, member: CurrentMembership, action: string, targetId: string) {
    return this.audit.log(
      { action, businessId: member.businessId, targetId, data: { memberId: member.id } },
      db,
    );
  }
}

function toService({ id, name, avgMinutes, isActive }: Service) {
  return { id, name: name as LocalizedText, avgMinutes, isActive };
}

function toQueue(
  queue: Queue & { services: Service[]; counters: { id: string }[] },
): QueueSettings {
  return {
    id: queue.id,
    name: queue.name as LocalizedText,
    state: queue.state,
    prefix: queue.prefix,
    maxSize: queue.maxSize,
    phoneRequired: queue.phoneRequired,
    question: queue.question as LocalizedText | null,
    waitingMessage: queue.waitingMessage as LocalizedText | null,
    noShowAfterMin: queue.noShowAfterMin,
    autoCallNext: queue.autoCallNext,
    autoClose: queue.autoClose,
    smsAlmost: queue.smsAlmost,
    smsCalled: queue.smsCalled,
    useWhatsapp: queue.useWhatsapp,
    allowRemote: queue.allowRemote,
    checkInMin: queue.checkInMin,
    maxDistance: queue.maxDistance,
    voices: queue.voices as Locale[],
    branchId: queue.branchId,
    hasDisplay: queue.displayKeyHash !== null,
    services: queue.services.map(toService),
    counterIds: queue.counters.map((counter) => counter.id),
  };
}

function toCounter(counter: Counter & { queues: { id: string }[] }): CounterSettings {
  const { id, label, memberId, isActive } = counter;
  return { id, label, memberId, isActive, queueIds: counter.queues.map((queue) => queue.id) };
}
