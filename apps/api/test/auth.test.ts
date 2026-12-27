import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { browser, createTestApp, newEmail, PASSWORD, register } from './helpers.js';

let app: NestExpressApplication;
let test: Awaited<ReturnType<typeof createTestApp>>;
beforeAll(async () => {
  test = await createTestApp();
  app = test.app;
});
afterAll(() => app.close());

const refreshCookie = (headers: Record<string, unknown>) =>
  (headers['set-cookie'] as string[])
    .find((item) => item.startsWith('dowr_refresh='))!
    .split(';')[0]!;

describe('register and login', () => {
  it('registers, logs out and logs in again', async () => {
    const { client, email } = await register(app);
    await client.get('/v1/me').expect(200);
    await client.post('/v1/auth/logout').expect(204);
    await client.get('/v1/me').expect(401);
    const { body } = await client
      .post('/v1/auth/login')
      .send({ email: email.toUpperCase(), password: PASSWORD })
      .expect(200);
    expect(body).toMatchObject({ email, memberships: [] });
    expect(JSON.stringify(body)).not.toMatch(/hash/i);
  });

  it('uses HttpOnly SameSite cookies and stores no readable secret', async () => {
    const email = newEmail();
    const response = await browser(app)
      .post('/v1/auth/register')
      .send({ name: 'A', email, password: PASSWORD, locale: 'ar' });
    for (const cookie of response.headers['set-cookie'] as unknown as string[]) {
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
    }
    const user = await app
      .get(PrismaService)
      .user.findUniqueOrThrow({ where: { email }, include: { sessions: true } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    const raw = refreshCookie(response.headers).split('=')[1]!;
    expect(user.sessions[0]!.tokenHash).not.toContain(raw);
  });

  it('refuses a taken email, bad input and wrong credentials', async () => {
    const { email } = await register(app);
    const client = browser(app);
    const taken = await client
      .post('/v1/auth/register')
      .send({ name: 'B', email, password: PASSWORD, locale: 'fr' })
      .expect(409);
    expect(taken.body.error.code).toBe('EMAIL_TAKEN');
    const invalid = await client
      .post('/v1/auth/register')
      .send({ email: 'x', password: '1' })
      .expect(400);
    expect(invalid.body.error.details.fields).toMatchObject({
      email: 'email',
      password: 'passwordShort',
    });

    const wrong = await client.post('/v1/auth/login').send({ email, password: 'nope' }).expect(401);
    const unknown = await client
      .post('/v1/auth/login')
      .send({ email: newEmail(), password: 'nope' })
      .expect(401);
    expect(unknown.body).toEqual(wrong.body);
  });

  it('blocks repeated attempts on one email, even from many addresses', async () => {
    const email = newEmail();
    const attempt = () => browser(app).post('/v1/auth/login').send({ email, password: 'x' });
    const first = await Promise.all(Array.from({ length: 10 }, attempt));
    expect(first.every((response) => response.status === 401)).toBe(true);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('refuses requests sent by other websites', async () => {
    const { client } = await register(app);
    const evil = await client
      .patch('/v1/me')
      .set('origin', 'https://evil.test')
      .send({ name: 'X' });
    expect(evil.status).toBe(403);
    await client
      .patch('/v1/me')
      .set('origin', process.env.APP_URL!)
      .send({ name: 'X' })
      .expect(200);
  });
});

describe('sessions', () => {
  it('rotates the refresh token, and tolerates two tabs', async () => {
    const { client, email } = await register(app);
    const login = await client.post('/v1/auth/login').send({ email, password: PASSWORD });
    const old = refreshCookie(login.headers);
    await browser(app).post('/v1/auth/refresh').set('cookie', old).expect(204);
    const second = await browser(app).post('/v1/auth/refresh').set('cookie', old).expect(409);
    expect(second.body.error.code).toBe('ALREADY_REFRESHED');
  });

  it('closes every session when an old refresh token comes back later', async () => {
    const { client, email, me } = await register(app);
    const login = await client.post('/v1/auth/login').send({ email, password: PASSWORD });
    const old = refreshCookie(login.headers);
    await client.post('/v1/auth/refresh').expect(204);
    await client.get('/v1/me').expect(200);
    await app.get(PrismaService).session.updateMany({
      where: { userId: me.id, revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    });
    await browser(app).post('/v1/auth/refresh').set('cookie', old).expect(401);
    await client.get('/v1/me').expect(401);
  });
});

describe('passwords', () => {
  it('resets by email once, and closes the other sessions', async () => {
    const { client, email } = await register(app);
    await browser(app).post('/v1/auth/forgot-password').send({ email }).expect(204);
    const token = test.tokenIn(test.mailTo(email)[0]);
    const other = browser(app);
    const body = { token, password: 'a brand new password' };
    await other.post('/v1/auth/reset-password').send(body).expect(200);
    await other.get('/v1/me').expect(200);
    await client.get('/v1/me').expect(401);
    const again = await browser(app).post('/v1/auth/reset-password').send(body).expect(400);
    expect(again.body.error.code).toBe('LINK_EXPIRED');
    await browser(app).post('/v1/auth/login').send({ email, password: PASSWORD }).expect(401);
  });

  it('gives the same answer for an unknown email', async () => {
    const email = newEmail();
    await browser(app).post('/v1/auth/forgot-password').send({ email }).expect(204);
    expect(test.mailTo(email)).toEqual([]);
  });

  it('needs the current password to change it', async () => {
    const { client } = await register(app);
    const password = 'another good password';
    await client.post('/v1/me/password').send({ currentPassword: 'no', password }).expect(400);
    await client.post('/v1/me/password').send({ currentPassword: PASSWORD, password }).expect(204);
    await client.get('/v1/me').expect(200);
  });
});
