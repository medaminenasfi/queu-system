import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  addMonths,
  type ApiEnv,
  type BillingDetails,
  effectivePlan,
  priceOf,
  type startPaymentSchema,
} from '@dowr/shared';
import * as Sentry from '@sentry/node';
import type { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { AppError } from '../common/app-error.js';
import { ENV } from '../config/config.tokens.js';
import type { Payment } from '../generated/prisma/client.js';
import { JobsService } from '../jobs/jobs.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LINK_MINUTES, PaymentProviders } from './payment-provider.js';

const MINUTE = 60_000;
/** A payment that was not confirmed after a day never will be. */
const GIVE_UP_MS = 24 * 60 * MINUTE;
/** A link is offered again while enough time is left to pay. */
const REUSE_MS = (LINK_MINUTES - 15) * MINUTE;

const ago = (ms: number) => new Date(Date.now() - ms);
const inTnd = (millimes: number) => (millimes / 1000).toFixed(3);

/** Pro Ultimate, paid online. */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger('Payments');

  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    private readonly prisma: PrismaService,
    private readonly providers: PaymentProviders,
    private readonly audit: AuditService,
    jobs: JobsService,
  ) {
    // For a webhook that never came
    jobs.every('payments', 5 * MINUTE, () => this.checkPending());
  }

  async billing(businessId: string): Promise<BillingDetails> {
    const [business, pending, changes] = await Promise.all([
      this.prisma.business.findUniqueOrThrow({ where: { id: businessId } }),
      this.prisma.payment.findFirst({
        where: {
          businessId,
          status: 'PENDING',
          url: { not: null },
          createdAt: { gt: ago(LINK_MINUTES * MINUTE) },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.planChange.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    const { PRO_PRICE_TND: monthly } = this.env;
    const canPay = this.providers.current && monthly && !hasNoEnd(business);
    return {
      prices: canPay
        ? { month: inTnd(priceOf(monthly, 1)), year: inTnd(priceOf(monthly, 12)) }
        : null,
      pending: pending && { url: pending.url!, amountTnd: pending.amountTnd.toFixed(3) },
      // Without the note: it is written for Dowr's own team
      changes: changes.map(({ id, plan, validUntil, amountTnd, createdAt }) => ({
        id,
        plan,
        validUntil: validUntil?.toISOString() ?? null,
        amountTnd: amountTnd?.toFixed(3) ?? null,
        createdAt: createdAt.toISOString(),
      })),
    };
  }

  async start(
    userId: string,
    businessId: string,
    { months }: z.infer<typeof startPaymentSchema>,
  ): Promise<{ url: string }> {
    const provider = this.providers.current;
    const { PRO_PRICE_TND: monthly } = this.env;
    if (!provider || !monthly) throw new AppError(409, 'PAYMENTS_OFF', 'Online payment is off');
    const business = await this.prisma.business.findUniqueOrThrow({ where: { id: businessId } });
    if (hasNoEnd(business)) throw new AppError(409, 'NO_END_DATE', 'This plan has no end date');

    const millimes = priceOf(monthly, months);
    const data = { businessId, months, provider: provider.name, amountTnd: inTnd(millimes) };
    const open = await this.prisma.payment.findFirst({
      where: { ...data, status: 'PENDING', url: { not: null }, createdAt: { gt: ago(REUSE_MS) } },
    });
    if (open) return { url: open.url! };

    const { id } = await this.prisma.payment.create({ data: { ...data, userId } });
    try {
      const description = `Dowr Pro Ultimate, ${months === 12 ? '12 mois' : '1 mois'}`;
      const link = await provider.start({ orderId: id, millimes, description });
      await this.prisma.payment.update({ where: { id }, data: link });
      return { url: link.url };
    } catch (error) {
      this.logger.error(`Payment ${id} not started: ${(error as Error).message}`);
      Sentry.captureException(error);
      await this.prisma.payment.update({ where: { id }, data: { status: 'EXPIRED' } });
      throw new AppError(502, 'PAYMENT_UNAVAILABLE', 'The payment service does not answer');
    }
  }

  /** Called by the provider. The reference is only a hint to go and ask. */
  async settle(ref: string) {
    const payment = await this.prisma.payment.findUnique({ where: { ref } });
    if (payment) await this.confirm(payment);
  }

  /** Called by the subscription page while a payment is open. */
  async check(businessId: string) {
    await this.confirmAll(
      await this.prisma.payment.findMany({
        where: { businessId, status: 'PENDING', createdAt: { gt: ago(GIVE_UP_MS) } },
        orderBy: { createdAt: 'desc' },
        take: 3,
      }),
    );
    return this.billing(businessId);
  }

  async checkPending() {
    const waiting = { status: 'PENDING', createdAt: { lt: ago(MINUTE) } };
    await this.confirmAll(
      await this.prisma.payment.findMany({
        where: waiting,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
    await this.prisma.payment.updateMany({
      where: { status: 'PENDING', createdAt: { lt: ago(GIVE_UP_MS) } },
      data: { status: 'EXPIRED' },
    });
  }

  private async confirmAll(payments: Payment[]) {
    for (const payment of payments) {
      await this.confirm(payment).catch((error: Error) =>
        this.logger.warn(`Payment ${payment.id} not checked: ${error.message}`),
      );
    }
  }

  /** Extends the plan exactly once, however often and from wherever it is called. */
  private async confirm(payment: Payment) {
    const provider = this.providers.current;
    // An expired one can still turn out to be paid
    if (payment.status === 'PAID' || !payment.ref || payment.provider !== provider?.name) return;
    const found = await provider.find(payment.ref);
    if (!found.isPaid) return;
    const expected = payment.amountTnd.mul(1000).toNumber();
    if (found.orderId !== payment.id || found.millimes !== expected || found.currency !== 'TND') {
      // Someone may have paid: a person has to look at it
      const message = `Payment ${payment.id} doesn't match what the provider says`;
      this.logger.error(message);
      Sentry.captureMessage(message, 'error');
      return;
    }

    await this.prisma.$transaction(async (db) => {
      const { businessId, userId, months, amountTnd } = payment;
      await db.$queryRaw`SELECT id FROM "Business" WHERE id = ${businessId} FOR UPDATE`;
      const claimed = await db.payment.updateMany({
        where: { id: payment.id, status: { not: 'PAID' } },
        data: { status: 'PAID', paidAt: new Date() },
      });
      if (claimed.count === 0) return;
      const business = await db.business.findUniqueOrThrow({ where: { id: businessId } });
      // Days already paid are kept
      const isActive = effectivePlan(business) === 'PRO';
      const from = isActive && business.planUntil ? business.planUntil : new Date();
      const validUntil = hasNoEnd(business) ? null : addMonths(from, months);
      await db.business.update({
        where: { id: businessId },
        data: { plan: 'PRO', planUntil: validUntil },
      });
      const change = await db.planChange.create({
        data: {
          businessId,
          plan: 'PRO',
          validUntil,
          amountTnd,
          note: `${payment.provider} ${payment.ref}`,
          byUserId: userId,
        },
      });
      const data = { plan: 'PRO', months, payment: payment.id };
      const entry = { action: 'plan.paid', userId, businessId, targetId: change.id, data };
      await this.audit.log(entry, db);
    });
  }
}

const hasNoEnd = ({ plan, planUntil }: { plan: string; planUntil: Date | null }) =>
  plan === 'PRO' && !planUntil;
