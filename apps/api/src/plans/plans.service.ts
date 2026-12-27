import { Injectable } from '@nestjs/common';
import {
  type changePlanSchema,
  effectivePlan,
  hasRoom,
  type LimitedResource,
  type OpeningHours,
  PLAN_LIMITS,
  type PlanUsage,
  serviceDateOf,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AppError } from '../common/app-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class PlansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Call inside a transaction, before adding something the plan limits.
   * Locks the business, so two simultaneous requests can't both take the last place.
   */
  async assertRoom(
    db: Prisma.TransactionClient,
    businessId: string,
    resource: LimitedResource,
    count: (db: Prisma.TransactionClient) => Promise<number>,
  ) {
    await db.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
    const business = await db.business.findUniqueOrThrow({ where: { id: businessId } });
    const plan = effectivePlan(business);
    if (!hasRoom(plan, resource, await count(db))) {
      const limit = PLAN_LIMITS[plan][resource];
      throw new AppError(403, 'PLAN_LIMIT', 'Plan limit reached', { resource, limit });
    }
  }

  /** Counted the same way as the limits. */
  async usage(businessId: string): Promise<PlanUsage> {
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    const today = serviceDateOf(
      new Date(),
      business.timezone,
      business.openingHours as OpeningHours | null,
    );
    const [queues, services, counters, members, branches, ticketsPerDay] = await Promise.all([
      this.prisma.queue.count({ where: { businessId } }),
      this.prisma.service.count({ where: { queue: { businessId }, isActive: true } }),
      this.prisma.counter.count({ where: { businessId, isActive: true } }),
      this.prisma.member.count({ where: { businessId } }),
      this.prisma.branch.count({ where: { businessId } }),
      this.prisma.ticket.count({ where: { queue: { businessId }, serviceDate: today } }),
    ]);
    return { queues, services, counters, members, branches, ticketsPerDay };
  }

  async change(userId: string, businessId: string, input: z.infer<typeof changePlanSchema>) {
    const { plan, amountTnd, note } = input;
    // Free never expires
    const planUntil = plan === 'FREE' || !input.validUntil ? null : new Date(input.validUntil);
    await this.prisma.$transaction(async (db) => {
      const found = await db.business.updateMany({
        where: { id: businessId },
        data: { plan, planUntil },
      });
      if (found.count === 0) throw new AppError(404, 'NOT_FOUND', 'Business not found');
      const change = await db.planChange.create({
        data: { businessId, plan, validUntil: planUntil, amountTnd, note, byUserId: userId },
      });
      await this.audit.log(
        { action: 'plan.changed', userId, businessId, targetId: change.id, data: { plan } },
        db,
      );
    });
  }
}
