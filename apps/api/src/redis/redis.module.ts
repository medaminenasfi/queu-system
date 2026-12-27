import { Global, Inject, Logger, Module, type OnModuleDestroy } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.tokens.js';

@Global()
@Module({
  providers: [
    {
      provide: Redis,
      inject: [ENV],
      useFactory: (env: ApiEnv) => {
        const logger = new Logger('Redis');
        const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1 });
        redis.on('error', (error: Error) => logger.warn(error.message));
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
