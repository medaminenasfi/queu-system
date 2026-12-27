import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ApiEnv } from '@dowr/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV } from '../config/config.tokens.js';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(ENV) env: ApiEnv) {
    super({
      adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
      // The longer formats repeat the query, names and phones included, and errors are logged
      errorFormat: 'minimal',
    });
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
