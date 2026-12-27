import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { ENV } from '../config/config.tokens.js';
import { toLocalInbox } from './local-inbox.js';
import {
  type NotificationChannel,
  type NotificationMessage,
  NotificationsService,
} from './notifications.service.js';

/**
 * WhatsApp Cloud API. "Accepted" is not "delivered": a number without WhatsApp may be accepted, and
 * only a webhook would tell.
 */
@Injectable()
export class WhatsappChannel implements NotificationChannel {
  readonly name = 'WHATSAPP';

  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    notifications: NotificationsService,
  ) {
    const isReady = env.WHATSAPP_API_URL && env.WHATSAPP_TOKEN;
    if (isReady || env.NODE_ENV === 'development') notifications.register(this);
  }

  async send({ to, body, template }: NotificationMessage) {
    const { WHATSAPP_API_URL: url, WHATSAPP_TOKEN: token } = this.env;
    if (!url || !token) return toLocalInbox(this.env, 'whatsapp', to, body);
    if (!template) throw new Error('WhatsApp needs a template');
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: to.replace(/\D/g, ''),
        type: 'template',
        template: {
          name: template.name,
          language: { code: template.locale },
          components: [
            {
              type: 'body',
              parameters: template.values.map((text) => ({ type: 'text', text })),
            },
          ],
        },
      }),
      signal: AbortSignal.timeout(9_000),
    });
    // Never include the answer: it repeats the phone number
    if (!response.ok) throw new Error(`WhatsApp answered ${response.status}`);
  }
}
