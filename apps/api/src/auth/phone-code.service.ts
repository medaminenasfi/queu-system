import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { type ApiEnv, DEFAULT_LOCALE, isLocale, type Locale } from '@dowr/shared';
import { Redis } from 'ioredis';
import { AppError } from '../common/app-error.js';
import { ENV } from '../config/config.tokens.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';

const MINUTES = 5;
const TEXTS: Record<Locale, (code: string) => string> = {
  fr: (code) =>
    `Dowr : votre code est ${code}, valable ${MINUTES} minutes. Ne le donnez à personne.`,
  ar: (code) => `Dowr: رمزك ${code} صالح ${MINUTES} دقائق. لا تعطه لأحد.`,
  en: (code) => `Dowr: your code is ${code}, valid for ${MINUTES} minutes. Never share it.`,
};

/** Codes sent by SMS. `purpose` separates logging in from adding a phone to one account. */
@Injectable()
export class PhoneCodeService {
  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(Redis) private readonly redis: Redis,
    private readonly notifications: NotificationsService,
    private readonly limits: RateLimitService,
  ) {}

  assertAvailable() {
    if (!this.notifications.has('SMS')) {
      throw new AppError(409, 'SMS_UNAVAILABLE', 'SMS is not available');
    }
  }

  /** A new code replaces the previous one. */
  async send(purpose: string, phone: string, locale: string) {
    const code = String(randomInt(1_000_000)).padStart(6, '0');
    await this.redis.set(this.key(purpose, phone), this.sign(code), 'EX', MINUTES * 60);
    const body = TEXTS[isLocale(locale) ? locale : DEFAULT_LOCALE](code);
    const message = { to: phone, title: '', body, url: '', ttlSeconds: MINUTES * 60 };
    return (await this.notifications.send('SMS', message)) === 'SENT';
  }

  /** True once per code. Six digits are safe only because attempts are counted. */
  async use(purpose: string, phone: string, code: string): Promise<boolean> {
    await this.limits.hit('phone-code', `${purpose}:${phone}`, 10, 3600);
    const key = this.key(purpose, phone);
    const expected = await this.redis.get(key);
    const given = this.sign(code);
    if (!expected || !timingSafeEqual(Buffer.from(expected), Buffer.from(given))) return false;
    return (await this.redis.del(key)) === 1;
  }

  /** Signed, so reading Redis gives no code and no phone number. */
  private sign(value: string) {
    return createHmac('sha256', this.env.JWT_ACCESS_SECRET).update(`phone:${value}`).digest('hex');
  }

  private key(purpose: string, phone: string) {
    return `phone-code:${this.sign(`${purpose}:${phone}`)}`;
  }
}
