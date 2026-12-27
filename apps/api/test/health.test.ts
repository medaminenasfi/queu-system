import type { NestExpressApplication } from '@nestjs/platform-express';
import { apiEnvSchema, parseEnv } from '@dowr/shared';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { ENV } from '../src/config/config.tokens.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RealtimeService } from '../src/realtime/realtime.service.js';
import { createApp } from './create-app.js';

let app: NestExpressApplication;
afterEach(() => app.close());

const env = parseEnv(apiEnvSchema, process.env);

describe('GET /v1/health', () => {
  it('is ok when the database and Redis answer', async () => {
    app = await createApp();
    const response = await request(app.getHttpServer()).get('/v1/health').expect(200);
    expect(response.body).toEqual({
      status: 'ok',
      checks: { api: 'up', database: 'up', redis: 'up' },
    });
  });

  it('keeps working without Redis: health says so, logins and live updates still answer', async () => {
    // Nothing listens on port 1
    app = await createApp((builder) =>
      builder.overrideProvider(ENV).useValue({ ...env, REDIS_URL: 'redis://127.0.0.1:1' }),
    );
    const server = app.getHttpServer();
    const response = await request(server).get('/v1/health').expect(503);
    expect(response.body.checks).toMatchObject({ database: 'up', redis: 'down' });

    const start = Date.now();
    await request(server)
      .post('/v1/auth/login')
      .send({ email: 'a@b.test', password: 'x' })
      .expect(401);
    expect(Date.now() - start).toBeLessThan(1000);
    // An unhandled rejection here would fail the test run
    app.get(RealtimeService).emit('business:x', 'test', {});
    await new Promise((resolve) => setTimeout(resolve, 200));
  });

  it('reports the database being down', async () => {
    app = await createApp((builder) =>
      builder
        .overrideProvider(PrismaService)
        .useValue({ $queryRaw: () => Promise.reject(new Error('down')) }),
    );
    const response = await request(app.getHttpServer()).get('/v1/health').expect(503);
    expect(response.body.checks).toMatchObject({ database: 'down', redis: 'up' });
  });
});

describe('errors', () => {
  it('uses the common format for unknown routes and invalid JSON', async () => {
    app = await createApp();
    const missing = await request(app.getHttpServer()).get('/v1/nope').expect(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const invalid = await request(app.getHttpServer())
      .post('/v1/health')
      .set('content-type', 'application/json')
      .send('{oops')
      .expect(400);
    expect(invalid.body.error.code).toBe('BAD_REQUEST');
  });
});
