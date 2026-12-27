import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { type PushSubscription, sendNotification, WebPushError } from 'web-push';
import { ENV } from '../config/config.tokens.js';
import {
  type NotificationChannel,
  type NotificationMessage,
  NotificationsService,
  RecipientGone,
} from './notifications.service.js';

/** Notifications from the browser, even when the page is closed. */
@Injectable()
export class PushChannel implements NotificationChannel {
  readonly name = 'PUSH';
  private readonly vapid;

  constructor(@Inject(ENV) env: ApiEnv, notifications: NotificationsService) {
    const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = env;
    if (!publicKey || !privateKey) return;
    // Push services want a contact address
    const email = /[^\s<>]+@[^\s<>]+/.exec(env.MAIL_FROM)?.[0];
    this.vapid = { subject: `mailto:${email}`, publicKey, privateKey };
    notifications.register(this);
  }

  /** `to` is the browser's subscription as JSON. */
  async send({ to, title, body, url, ttlSeconds }: NotificationMessage) {
    const subscription = JSON.parse(to) as PushSubscription;
    try {
      await sendNotification(subscription, JSON.stringify({ title, body, url }), {
        vapidDetails: this.vapid,
        TTL: ttlSeconds,
        urgency: 'high',
        timeout: 9_000,
      });
    } catch (error) {
      // The customer took the permission back, or removed the browser
      const status = error instanceof WebPushError ? error.statusCode : 0;
      if (status === 404 || status === 410) throw new RecipientGone();
      throw error;
    }
  }
}
