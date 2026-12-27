import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  type ApiEnv,
  effectivePlan,
  hasFeature,
  type Locale,
  type MessageChannel,
  type Plan,
  type pushSubscriptionSchema,
  type Urls,
} from '@dowr/shared';
import type { z } from 'zod';
import { AppError } from '../common/app-error.js';
import { ENV, URLS } from '../config/config.tokens.js';
import type { Business, Queue, Ticket } from '../generated/prisma/client.js';
import {
  type NotificationMessage,
  NotificationsService,
} from '../notifications/notifications.service.js';
import { fitSms } from '../notifications/sms.text.js';
import { CreditsService } from '../plans/credits.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ALERT_TEXTS, type AlertType, SMS_TEXTS, WHATSAPP_TEMPLATES } from './alert.texts.js';
import { needsCheckIn } from './check-in.js';

const DEVICES_PER_TICKET = 5;
const TTL_SECONDS: Record<AlertType, number> = { ALMOST: 600, LEAVE: 600, CALLED: 300 };

/** Messages that reach customers when the ticket page is closed. */
@Injectable()
export class AlertsService {
  private readonly logger = new Logger('Alerts');

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly credits: CreditsService,
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(URLS) private readonly urls: Urls,
  ) {}

  publicKey(plan: Plan) {
    const isOn = hasFeature(plan, 'push') && this.notifications.has('PUSH');
    return (isOn && this.env.VAPID_PUBLIC_KEY) || null;
  }

  /** How a customer of this queue who leaves a phone number is told, best way first. */
  channels(queue: Queue & { business: Business }): MessageChannel[] {
    const { business, smsAlmost, smsCalled, useWhatsapp } = queue;
    if (!(smsAlmost || smsCalled) || business.smsCredits <= 0) return [];
    const plan = effectivePlan(business);
    const wanted: MessageChannel[] = [];
    if (useWhatsapp && hasFeature(plan, 'whatsapp')) wanted.push('WHATSAPP');
    if (hasFeature(plan, 'sms')) wanted.push('SMS');
    return wanted.filter((name) => this.notifications.has(name));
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
    if (count > 0) this.start(ticket.id, needsCheckIn(ticket) ? 'LEAVE' : 'ALMOST');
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
    const details = {
      code: ticket.displayCode,
      business: business.name,
      counter: ticket.counter?.label ?? null,
    };
    const text = ALERT_TEXTS[locale][type](details);
    const url = this.urls.ticket(locale, ticket.publicToken);
    const results = await Promise.all(
      ticket.pushSubscriptions.map(async ({ id, endpoint, keys }) => {
        const to = JSON.stringify({ endpoint, keys });
        const message = { to, ...text, url, ttlSeconds: TTL_SECONDS[type] };
        const status = await this.notifications.send('PUSH', message);
        if (status === 'GONE') await this.prisma.pushSubscription.deleteMany({ where: { id } });
        await this.prisma.notificationLog.create({
          data: { ticketId, channel: 'PUSH', type, status },
        });
        return status;
      }),
    );
    // Push is free, so an SMS is only for people it can't reach
    const isWanted = type === 'CALLED' ? ticket.queue.smsCalled : ticket.queue.smsAlmost;
    if (!isWanted || !ticket.phone || results.includes('SENT')) return;
    const body = fitSms(business.name, (name) =>
      SMS_TEXTS[locale][type]({ ...details, business: name }),
    );
    const number = [details.code, details.counter].filter(Boolean).join(', ');
    const values = [number, business.name];
    const template = { name: WHATSAPP_TEMPLATES[type], locale, values };
    await this.message(ticket.queue, ticketId, type, { to: ticket.phone, body, template });
  }

  /** The credit is taken first and given back if the message doesn't leave. */
  private async message(
    queue: Queue & { business: Business },
    ticketId: string,
    type: AlertType,
    content: Pick<NotificationMessage, 'to' | 'body' | 'template'>,
  ) {
    const { businessId } = queue;
    const message = { ...content, title: '', url: '', ttlSeconds: TTL_SECONDS[type] };
    for (const channel of this.channels(queue)) {
      if (!(await this.credits.spend(businessId, ticketId, channel))) return;
      const status = await this.notifications.send(channel, message);
      if (status !== 'SENT') await this.credits.refund(businessId, ticketId);
      await this.prisma.notificationLog.create({ data: { ticketId, channel, type, status } });
      if (status === 'SENT') return;
    }
  }
}
