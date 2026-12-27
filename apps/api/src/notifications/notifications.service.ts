import { Injectable, Logger } from '@nestjs/common';
import type { Locale } from '@dowr/shared';

export type ChannelName = 'PUSH' | 'SMS' | 'WHATSAPP';
export interface NotificationMessage {
  /** Push subscription or phone number, depending on the channel. Never logged. */
  to: string;
  title: string;
  body: string;
  url: string;
  /** WhatsApp only accepts approved texts, by name. */
  template?: { name: string; locale: Locale; values: string[] };
  /** After this many seconds the message is no longer useful. */
  ttlSeconds: number;
}
export interface NotificationChannel {
  readonly name: ChannelName;
  send(message: NotificationMessage): Promise<void>;
}
export type NotificationStatus = 'SENT' | 'FAILED' | 'GONE' | 'UNAVAILABLE';
/** Thrown by a channel when this recipient will never work again. */
export class RecipientGone extends Error {}

const TIMEOUT_MS = 10_000;

/** One door for every channel. A failing provider never breaks the queue. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');
  private readonly channels = new Map<ChannelName, NotificationChannel>();

  register(channel: NotificationChannel) {
    this.channels.set(channel.name, channel);
  }

  has(name: ChannelName) {
    return this.channels.has(name);
  }

  async send(
    name: ChannelName,
    message: NotificationMessage,
    timeoutMs = TIMEOUT_MS,
  ): Promise<NotificationStatus> {
    const channel = this.channels.get(name);
    if (!channel) return 'UNAVAILABLE';
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    });
    try {
      await Promise.race([channel.send(message), timeout]);
      return 'SENT';
    } catch (error) {
      if (error instanceof RecipientGone) return 'GONE';
      this.logger.warn(`${name} failed: ${(error as Error).name}`);
      return 'FAILED';
    } finally {
      clearTimeout(timer);
    }
  }
}
