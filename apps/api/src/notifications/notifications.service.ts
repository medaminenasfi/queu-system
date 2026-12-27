import { Injectable, Logger } from '@nestjs/common';

export type ChannelName = 'PUSH' | 'SMS' | 'WHATSAPP';
export interface NotificationMessage {
  /** Push subscription or phone number, depending on the channel. Never logged. */
  to: string;
  title: string;
  body: string;
  url: string;
}
export interface NotificationChannel {
  readonly name: ChannelName;
  send(message: NotificationMessage): Promise<void>;
}
export type NotificationStatus = 'SENT' | 'FAILED' | 'UNAVAILABLE';

const TIMEOUT_MS = 10_000;

/** One door for every channel. A failing provider never breaks the queue. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');
  private readonly channels = new Map<ChannelName, NotificationChannel>();

  register(channel: NotificationChannel) {
    this.channels.set(channel.name, channel);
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
      this.logger.warn(`${name} failed: ${(error as Error).name}`);
      return 'FAILED';
    } finally {
      clearTimeout(timer);
    }
  }
}
