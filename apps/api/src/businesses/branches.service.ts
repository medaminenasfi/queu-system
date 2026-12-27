import { Injectable } from '@nestjs/common';
import type {
  BranchSummary,
  createBranchSchema,
  OpeningHours,
  updateBranchSchema,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import type { CurrentMembership } from '../auth/auth.guard.js';
import { AppError } from '../common/app-error.js';
import { type Branch, Prisma } from '../generated/prisma/client.js';
import { PlansService } from '../plans/plans.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LiveService } from '../queues/live.service.js';

const WITH_COUNT = { _count: { select: { queues: true } } } as const;

/** The places of a business. Its queues belong to one of them. */
@Injectable()
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly audit: AuditService,
    private readonly live: LiveService,
  ) {}

  async list(businessId: string): Promise<BranchSummary[]> {
    const rows = await this.prisma.branch.findMany({
      where: { businessId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: WITH_COUNT,
    });
    return rows.map(toSummary);
  }

  async create({ businessId, id }: CurrentMembership, input: z.infer<typeof createBranchSchema>) {
    const branch = await this.prisma.$transaction(async (db) => {
      await this.plans.assertRoom(db, businessId, 'branches', (tx) =>
        tx.branch.count({ where: { businessId } }),
      );
      const data = { ...input, businessId };
      const branch = await db.branch.create({ data, include: WITH_COUNT });
      await this.log(db, businessId, id, 'branch.created', branch.id);
      return branch;
    });
    return toSummary(branch);
  }

  async update(
    { businessId, id: memberId }: CurrentMembership,
    id: string,
    { openingHours, location, ...rest }: z.infer<typeof updateBranchSchema>,
  ) {
    const branch = await this.prisma.$transaction(async (db) => {
      const branch = await db.branch.update({
        where: { id, businessId },
        data: {
          ...rest,
          ...(openingHours !== undefined && { openingHours: openingHours ?? Prisma.DbNull }),
          ...(location !== undefined && {
            latitude: location?.latitude ?? null,
            longitude: location?.longitude ?? null,
          }),
        },
        include: { ...WITH_COUNT, queues: { select: { id: true } } },
      });
      await this.log(db, businessId, memberId, 'branch.updated', id);
      return branch;
    });
    for (const queue of branch.queues) await this.live.publish(queue.id);
    return toSummary(branch);
  }

  /** Only an empty branch: queues and their history are never deleted by accident. */
  async remove({ businessId, id: memberId }: CurrentMembership, id: string) {
    await this.prisma.$transaction(async (db) => {
      await db.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
      if ((await db.queue.count({ where: { branchId: id } })) > 0) {
        throw new AppError(409, 'BRANCH_IN_USE', 'Move its queues first');
      }
      if ((await db.branch.count({ where: { businessId } })) === 1) {
        throw new AppError(409, 'LAST_BRANCH', 'A business needs one branch');
      }
      await db.branch.delete({ where: { id, businessId } });
      await this.log(db, businessId, memberId, 'branch.removed', id);
    });
  }

  private log(
    db: Prisma.TransactionClient,
    businessId: string,
    memberId: string,
    action: string,
    targetId: string,
  ) {
    return this.audit.log({ action, businessId, targetId, data: { memberId } }, db);
  }
}

function toSummary(branch: Branch & { _count: { queues: number } }): BranchSummary {
  const { id, name, address, openingHours, latitude, longitude } = branch;
  return {
    id,
    name,
    address,
    openingHours: openingHours as OpeningHours | null,
    location: latitude === null || longitude === null ? null : { latitude, longitude },
    queues: branch._count.queues,
  };
}
