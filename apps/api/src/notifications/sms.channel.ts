import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { createTransport } from 'nodemailer';
import { ENV } from '../config/config.tokens.js';
import {
  type NotificationChannel,
  type NotificationMessage,
  NotificationsService,
} from './notifications.service.js';

/**
 * No provider is chosen yet (REQUIREMENTS.md Q5). `viaGateway` is the only thing to adapt to the
 * provider's documentation: it must throw when the SMS was not accepted, so the credit is given back.
 */
@Injectable()
export class SmsChannel implements NotificationChannel {
  readonly name = 'SMS';
  private readonly deliver: (to: string, text: string) => Promise<unknown>;

  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    notifications: NotificationsService,
  ) {
    const { SMS_GATEWAY_URL: url } = env;
    this.deliver = url
      ? (to, text) => this.viaGateway(url, to, text)
      : (to, text) => this.toLocalInbox(to, text);
    if (url || env.NODE_ENV === 'development') notifications.register(this);
  }

  async send({ to, body }: NotificationMessage) {
    await this.deliver(to, body);
  }

  private async viaGateway(url: string, to: string, text: string) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.env.SMS_GATEWAY_TOKEN ?? ''}`,
      },
      body: JSON.stringify({ from: this.env.SMS_SENDER, to, text }),
      signal: AbortSignal.timeout(9_000),
    });
    // Never include the answer: it may repeat the phone number
    if (!response.ok) throw new Error(`Gateway answered ${response.status}`);
  }

  /** Development: read it in Mailpit, addressed to <number>@sms.localhost. */
  private async toLocalInbox(to: string, text: string) {
    const transport = createTransport(this.env.SMTP_URL);
    const address = `${to.replace(/\D/g, '')}@sms.localhost`;
    await transport.sendMail({ from: this.env.MAIL_FROM, to: address, subject: 'SMS', text });
    transport.close();
  }
}
