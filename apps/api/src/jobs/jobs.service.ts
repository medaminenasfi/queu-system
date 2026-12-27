import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import * as Sentry from '@sentry/node';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { ENV } from '../config/config.tokens.js';

const NAME = 'dowr-jobs';
const CHECK_MS = 60_000;

/** Repeated background work. With several API processes, each run happens in only one of them. */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Jobs');
  private readonly jobs = new Map<string, { everyMs: number; run: () => Promise<unknown> }>();
  private stop: (() => Promise<void>) | null = null;

  constructor(@Inject(ENV) private readonly env: ApiEnv) {}

  every(name: string, everyMs: number, run: () => Promise<unknown>) {
    this.jobs.set(name, { everyMs, run });
  }

  onApplicationBootstrap() {
    // Tests run the work themselves, at the moment they choose
    if (this.env.NODE_ENV !== 'test') this.start();
  }

  start(prefix = 'jobs', checkMs = CHECK_MS) {
    const connect = () => {
      const redis = new Redis(this.env.REDIS_URL, { maxRetriesPerRequest: null });
      redis.on('error', () => {}); // already logged by the main connection
      return redis;
    };
    const connections = [connect(), connect()];
    const queue = new Queue(NAME, { connection: connections[0]!, prefix });
    const worker = new Worker(NAME, async ({ name }) => this.jobs.get(name)?.run(), {
      connection: connections[1]!,
      prefix,
      concurrency: 4,
    });
    queue.on('error', () => {});
    worker.on('error', (error) => this.logger.warn(error.message));
    worker.on('failed', (job, error) => {
      Sentry.captureException(error);
      this.logger.error(`${job?.name} failed: ${error.stack ?? error.message}`);
    });

    // Repeated, because an emptied Redis also forgets the schedule
    const schedule = async () => {
      for (const [name, { everyMs }] of this.jobs) {
        const known = await queue.getJobScheduler(name);
        if (Number(known?.every) === everyMs) continue;
        const opts = { removeOnComplete: true, removeOnFail: 100 };
        await queue.upsertJobScheduler(name, { every: everyMs }, { name, opts });
      }
    };
    const check = () =>
      void schedule().catch((error: Error) => this.logger.warn(`Schedule: ${error.message}`));
    check();
    const timer = setInterval(check, checkMs);

    this.stop = async () => {
      clearInterval(timer);
      // Lets running work finish, unless Redis is gone
      await Promise.race([
        Promise.allSettled([worker.close(), queue.close()]),
        new Promise((resolve) => setTimeout(resolve, 5_000).unref()),
      ]);
      connections.forEach((redis) => redis.disconnect());
    };
  }

  async onModuleDestroy() {
    await this.stop?.();
    this.stop = null;
  }
}
