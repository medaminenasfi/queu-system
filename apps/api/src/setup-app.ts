import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ErrorFilter } from './common/error.filter.js';

/** Shared by the real server and the tests, so both behave the same. */
export function setupApp(app: NestExpressApplication) {
  app.setGlobalPrefix('v1');
  app.disable('x-powered-by');
  // One reverse proxy in front (Nginx, or Next.js in development)
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalFilters(new ErrorFilter());
  app.enableShutdownHooks();
}
