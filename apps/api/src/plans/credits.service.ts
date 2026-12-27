import { Injectable } from '@nestjs/common';
import type {
  addCreditsSchema,
  CreditEntrySummary,
  CreditReason,
  MessageChannel,
} from '@dowr/shared';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AppError } from '../common/app-error.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const SHOWN = 50;

/** Prepaid messages. The balance and its history always change together. */
@Injectable()
export class CreditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Takes one credit. False when none is left. */
  spend(businessId: string, ticketId: string, reason: MessageChannel) {
    return this.prisma.$transaction((db) => this.change(db, businessId, -1, { reason, ticketId }));
  }

  refund(businessId: string, ticketId: string) {
    return this.prisma.$transaction((db) =>
      this.change(db, businessId, 1, { reason: 'REFUND', ticketId }),
    );
  }

  /** A pack was paid, or a mistake is corrected. */
  async add(userId: string, businessId: string, input: z.infer<typeof addCreditsSchema>) {
    const { credits, amountTnd, note } = input;
    const reason = credits > 0 ? 'PACK' : 'CORRECTION';
    await this.prisma.$transaction(async (db) => {
      if ((await db.business.count({ where: { id: businessId } })) === 0) {
        throw new AppError(404, 'NOT_FOUND', 'Business not found');
      }
      const data = { reason, amountTnd, note, byUserId: userId } as const;
      if (!(await this.change(db, businessId, credits, data))) {
        throw new AppError(409, 'NOT_ENOUGH_CREDITS', 'The balance cannot go below zero');
      }
      const entry = { action: 'credits.changed', userId, businessId, data: { credits } };
      await this.audit.log(entry, db);
    });
  }

  async history(businessId: string): Promise<CreditEntrySummary[]> {
    const rows = await this.prisma.creditEntry.findMany({
      where: { businessId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: SHOWN,
    });
    return rows.map(({ id, delta, balance, reason, createdAt }) => ({
      id,
      delta,
      balance,
      reason: reason as CreditReason,
      createdAt: createdAt.toISOString(),
    }));
  }

  /** The condition is part of the update, so simultaneous sends can't share the last credit. */
  private async change(
    db: Prisma.TransactionClient,
    businessId: string,
    delta: number,
    entry: Pick<
      Prisma.CreditEntryUncheckedCreateInput,
      'ticketId' | 'amountTnd' | 'note' | 'byUserId'
    > & { reason: CreditReason },
  ): Promise<boolean> {
    const [business] = await db.business.updateManyAndReturn({
      where: { id: businessId, smsCredits: { gte: -delta } },
      data: { smsCredits: { increment: delta } },
      select: { smsCredits: true },
    });
    if (!business) return false;
    await db.creditEntry.create({
      data: { businessId, delta, balance: business.smsCredits, ...entry },
    });
    return true;
  }
}
