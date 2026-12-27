import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Urls } from '@dowr/shared';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ErrorFilter } from './common/error.filter.js';
import { URLS } from './config/config.tokens.js';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';

/** Shared by the real server and the tests, so both behave the same. */
export function setupApp(app: NestExpressApplication) {
  app.setGlobalPrefix('v1');
  app.disable('x-powered-by');
  // One reverse proxy in front (Nginx, or Next.js in development)
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  app.useWebSocketAdapter(new RedisIoAdapter(app, app.get<Urls>(URLS).webOrigins()));
  app.enableShutdownHooks();
}
