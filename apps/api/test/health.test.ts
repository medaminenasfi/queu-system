import type { NestExpressApplication } from '@nestjs/platform-express';
import { Redis } from 'ioredis';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createApp } from './create-app.js';

let app: NestExpressApplication;
afterEach(() => app.close());

describe('GET /v1/health', () => {
  it('is ok when the database and Redis answer', async () => {
    app = await createApp();
    const response = await request(app.getHttpServer()).get('/v1/health').expect(200);
    expect(response.body).toEqual({
      status: 'ok',
      checks: { api: 'up', database: 'up', redis: 'up' },
    });
  });

  it('reports Redis being down', async () => {
    app = await createApp((builder) =>
      builder
        .overrideProvider(Redis)
        .useValue({ ping: () => Promise.reject(new Error('down')), disconnect: () => {} }),
    );
    const response = await request(app.getHttpServer()).get('/v1/health').expect(503);
    expect(response.body.checks).toMatchObject({ database: 'up', redis: 'down' });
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
