import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type ApiEnv,
  effectivePlan,
  hasFeature,
  type Locale,
  type Plan,
  type pushSubscriptionSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AppError } from '../common/app-error.js';
import { ENV, URLS } from '../config/config.tokens.js';
import type { Ticket } from '../generated/prisma/client.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ALERT_TEXTS, type AlertType } from './alert.texts.js';

const DEVICES_PER_TICKET = 5;
const TTL_SECONDS: Record<AlertType, number> = { ALMOST: 600, CALLED: 300 };

/** Messages that reach customers when the ticket page is closed. */
@Injectable()
export class AlertsService {
  private readonly logger = new Logger('Alerts');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  publicKey(plan: Plan) {
    const isOn = hasFeature(plan, 'push') && this.notifications.has('PUSH');
    return (isOn && this.env.VAPID_PUBLIC_KEY) || null;
  }

  async subscribe(
    ticket: Ticket,
    plan: Plan,
    { endpoint, keys }: z.infer<typeof pushSubscriptionSchema>,
  ) {
    if (!hasFeature(plan, 'push')) {
      throw new AppError(403, 'PLAN_FEATURE', 'Not included in this plan', { feature: 'push' });
    }
    if (!['WAITING', 'CALLED'].includes(ticket.status)) {
      throw new AppError(409, 'BAD_STATUS', 'This ticket is finished');
    }
    const ticketId = ticket.id;
    const others = { ticketId, endpoint: { not: endpoint } };
    if ((await this.prisma.pushSubscription.count({ where: others })) >= DEVICES_PER_TICKET) {
      throw new AppError(429, 'RATE_LIMITED', 'Too many devices for one ticket');
    }
    await this.prisma.pushSubscription.upsert({
      where: { ticketId_endpoint: { ticketId, endpoint } },
      update: { keys },
      create: { ticketId, endpoint, keys },
    });
  }

  /** Once per ticket, even with several API processes. True for the one that sends it. */
  async almost(ticket: Ticket): Promise<boolean> {
    const { count } = await this.prisma.ticket.updateMany({
      where: { id: ticket.id, status: 'WAITING', almostNotifiedAt: null },
      data: { almostNotifiedAt: new Date() },
    });
    if (count > 0) this.start(ticket.id, 'ALMOST');
    return count > 0;
  }

  /** Once per call. A second call after "ring again" is a new one. */
  called(ticket: Ticket) {
    this.start(ticket.id, 'CALLED');
  }

  /** Never awaited: a slow phone network must not slow down the queue. */
  private start(ticketId: string, type: AlertType) {
    this.send(ticketId, type).catch((error: Error) => this.logger.error(error.stack));
  }

  private async send(ticketId: string, type: AlertType) {
    const ticket = await this.prisma.ticket.findUniqueOrThrow({
      where: { id: ticketId },
      include: {
        counter: true,
        pushSubscriptions: true,
        queue: { include: { business: true } },
      },
    });
    const { business } = ticket.queue;
    if (!hasFeature(effectivePlan(business), 'push')) return;
    const locale = ticket.locale as Locale;
    const text = ALERT_TEXTS[locale][type]({
      code: ticket.displayCode,
      business: business.name,
      counter: ticket.counter?.label ?? null,
    });
    const url = this.urls.ticket(locale, ticket.publicToken);
    await Promise.all(
      ticket.pushSubscriptions.map(async ({ id, endpoint, keys }) => {
        const to = JSON.stringify({ endpoint, keys });
        const message = { to, ...text, url, ttlSeconds: TTL_SECONDS[type] };
        const status = await this.notifications.send('PUSH', message);
        if (status === 'GONE') await this.prisma.pushSubscription.deleteMany({ where: { id } });
        await this.prisma.notificationLog.create({
          data: { ticketId, channel: 'PUSH', type, status },
        });
      }),
    );
  }
}
