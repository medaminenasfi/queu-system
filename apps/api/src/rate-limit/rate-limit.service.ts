import { Inject, Injectable, Logger } from '@nestjs/common';
import { Redis } from 'ioredis';
import { AppError } from '../common/app-error.js';
import { hashToken } from '../common/tokens.js';

const SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {count, redis.call('TTL', KEYS[1])}`;

@Injectable()
export class RateLimitService {
  private readonly logger = new Logger('RateLimit');

  constructor(@Inject(Redis) private readonly redis: Redis) {}

  /** Counts one attempt and refuses it above `limit` per window. Keys are hashed: no emails in Redis. */
  async hit(name: string, subject: string, limit: number, windowSeconds: number) {
    let count: number;
    let ttl: number;
    try {
      const key = `rl:${name}:${hashToken(subject)}`;
      [count, ttl] = (await this.redis.eval(SCRIPT, 1, key, windowSeconds)) as [number, number];
    } catch (error) {
      // Redis being down must not lock everyone out
      this.logger.warn(`Rate limit skipped: ${(error as Error).message}`);
      return;
    }
    if (count > limit) {
      throw new AppError(429, 'RATE_LIMITED', 'Too many attempts', { retryAfterSeconds: ttl });
    }
  }
}
