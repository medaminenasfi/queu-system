import { once } from 'node:events';
import { Global, Inject, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.tokens.js';

const STARTUP_WAIT_MS = 2000;

@Global()
@Module({
  providers: [
    {
      provide: Redis,
      inject: [ENV],
      useFactory: async (env: ApiEnv) => {
        const logger = new Logger('Redis');
        const redis = new Redis(env.REDIS_URL, {
          // During an outage commands fail at once instead of making customers wait
          enableOfflineQueue: false,
          maxRetriesPerRequest: 0,
          commandTimeout: 2000,
        });
        redis.on('error', (error: Error) => logger.warn(error.message));
        // Give it a moment to connect, but start anyway if it can't
        const signal = AbortSignal.timeout(STARTUP_WAIT_MS);
        await once(redis, 'ready', { signal }).catch(() => {});
        return redis;
      },
    },
  ],
  exports: [Redis],
})
export class RedisModule implements OnModuleDestroy {
  constructor(@Inject(Redis) private readonly redis: Redis) {}

  onModuleDestroy() {
    this.redis.disconnect();
  }
}
