import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  browser,
  createBusiness as createFree,
  type Browser,
  createTestApp,
  join,
  newEmail,
  register,
  setPlan,
} from './helpers.js';

let app: NestExpressApplication;
let test: Awaited<ReturnType<typeof createTestApp>>;
beforeAll(async () => {
  test = await createTestApp();
  app = test.app;
});
afterAll(() => app.close());

/** These tests are about teams, which need Pro Ultimate. */
async function createBusiness(client: Browser, name?: string) {
  const business = await createFree(client, name);
  await setPlan(app, business.id, 'PRO');
  return business;
}

describe('business profile', () => {
  it('creates and edits a business', async () => {
    const { client } = await register(app);
    const business = await createFree(client, 'Salon Élégance');
    expect(business.slug).toMatch(/^salon-elegance/);
    const openingHours = { mon: [{ open: '08:00', close: '12:00' }] };
    const { body } = await client
      .patch(`/v1/businesses/${business.id}`)
      .send({ address: 'Tunis', languages: ['ar', 'fr', 'ar'], openingHours, plan: 'PRO' })
      .expect(200);
    expect(body).toMatchObject({ address: 'Tunis', languages: ['ar', 'fr'], openingHours });
    const saved = await app
      .get(PrismaService)
      .business.findUniqueOrThrow({ where: { id: business.id } });
    expect(saved.plan).toBe('FREE');
  });

  it('gives different slugs to equal names, including Arabic ones', async () => {
    const { client } = await register(app);
    const names = ['صالون النور', 'صالون النور', 'Same', 'Same'];
    const slugs = [];
    for (const name of names) slugs.push((await createBusiness(client, name)).slug);
    expect(new Set(slugs).size).toBe(4);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/);
  });
});

describe('access control', () => {
  it("hides business B from A's owner", async () => {
    const [a, b] = await Promise.all([register(app), register(app)]);
    await createBusiness(a.client);
    const businessB = await createBusiness(b.client);
    const { email } = await register(app);
    const memberB = await join(b.client, businessB.id, email, 'STAFF');
    const url = `/v1/businesses/${businessB.id}`;
    const attempts = [
      a.client.get(url),
      a.client.patch(url).send({ name: 'Hacked' }),
      a.client.get(`${url}/members`),
      a.client.post(`${url}/members`).send({ name: 'X', email: newEmail(), role: 'MANAGER' }),
      a.client.patch(`${url}/members/${memberB}`).send({ role: 'MANAGER' }),
      a.client.delete(`${url}/members/${memberB}`),
    ];
    for (const attempt of attempts) expect((await attempt).status).toBe(404);
  });

  it("can't reach B's member through A's own business", async () => {
    const [a, b] = await Promise.all([register(app), register(app)]);
    const businessA = await createBusiness(a.client);
    const businessB = await createBusiness(b.client);
    const { email } = await register(app);
    const memberB = await join(b.client, businessB.id, email, 'STAFF');
    await a.client.delete(`/v1/businesses/${businessA.id}/members/${memberB}`).expect(404);
    await a.client
      .patch(`/v1/businesses/${businessA.id}/members/${memberB}`)
      .send({ role: 'MANAGER' })
      .expect(404);
  });

  it.each(['STAFF', 'MANAGER'] as const)('refuses owner actions to %s', async (role) => {
    const [owner, other] = await Promise.all([register(app), register(app)]);
    const business = await createBusiness(owner.client);
    const memberId = await join(owner.client, business.id, other.email, role);
    const url = `/v1/businesses/${business.id}`;
    await other.client.get(url).expect(200);
    await other.client.patch(url).send({ name: 'Mine now' }).expect(403);
    await other.client.get(`${url}/members`).expect(403);
    await other.client.patch(`${url}/members/${memberId}`).send({ role: 'MANAGER' }).expect(403);
    await other.client.delete(`${url}/members/${memberId}`).expect(403);
  });

  it('needs a login, or a TV key, on every route that is not explicitly public', async () => {
    const PUBLIC = [
      'get /v1/health',
      'post /v1/auth/register',
      'post /v1/auth/login',
      'post /v1/auth/refresh',
      'post /v1/auth/logout',
      'post /v1/auth/forgot-password',
      'post /v1/auth/reset-password',
      'get /v1/auth/google',
      'get /v1/auth/google/callback',
      'post /v1/auth/phone/code',
      'post /v1/auth/phone/login',
      'get /v1/public/payments/webhook',
      'post /v1/public/entry-points/:code/scan',
      'get /v1/public/queues/:slug',
      'get /v1/public/queue/:slug/:queue',
      'post /v1/public/queue/:queue/join',
      'get /v1/public/ticket/:token',
      'post /v1/public/ticket/:token/feedback',
      'post /v1/public/ticket/:token/coming',
      'post /v1/public/ticket/:token/check-in',
      'post /v1/public/ticket/:token/push-subscribe',
      'post /v1/public/ticket/:token/delay',
      'post /v1/public/ticket/:token/cancel',
      'get /v1/public/logos/:owner/:name',
      'get /v1/public/slides/:owner/:name',
      'post /v1/display/session',
    ];
    type Layer = { route?: { path: string; methods: Record<string, boolean> } };
    const { router } = app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } };
    const routes = router.stack.flatMap(({ route }) =>
      route ? Object.keys(route.methods).map((method) => `${method} ${route.path}`) : [],
    );
    expect(routes.length).toBeGreaterThan(PUBLIC.length + 8);
    expect(routes).toEqual(expect.arrayContaining(PUBLIC));
    for (const route of routes.filter((item) => !PUBLIC.includes(item))) {
      const [method, path] = route.split(' ') as ['get' | 'post', string];
      const response = await browser(app)[method](path.replace(/:\w+/g, 'x'));
      expect(response.status, route).toBe(401);
    }
  });
});

describe('members', () => {
  it('invites a new person, who chooses a password and gets in', async () => {
    const owner = await register(app);
    const business = await createBusiness(owner.client);
    const email = newEmail();
    await join(owner.client, business.id, email, 'STAFF');
    const url = `/v1/businesses/${business.id}/members`;
    const pending = await owner.client.get(url);
    expect(pending.body[1]).toMatchObject({ email, role: 'STAFF', pending: true });

    const [mail] = test.mailTo(email);
    expect(mail?.kind).toBe('invite');
    const guest = browser(app);
    const { body } = await guest
      .post('/v1/auth/reset-password')
      .send({ token: test.tokenIn(mail), password: 'my own password' })
      .expect(200);
    expect(body.memberships).toMatchObject([{ role: 'STAFF', business: { id: business.id } }]);
  });

  it('changes a role, removes a member, and cuts access at once', async () => {
    const [owner, other] = await Promise.all([register(app), register(app)]);
    const business = await createBusiness(owner.client);
    const memberId = await join(owner.client, business.id, other.email, 'STAFF');
    expect(test.mailTo(other.email)[0]?.kind).toBe('added');
    const url = `/v1/businesses/${business.id}/members`;
    await owner.client.post(url).send({ name: 'X', email: other.email, role: 'STAFF' }).expect(409);
    await owner.client.patch(`${url}/${memberId}`).send({ role: 'MANAGER' }).expect(204);
    await owner.client.patch(`${url}/${memberId}`).send({ role: 'OWNER' }).expect(400);
    await owner.client.delete(`${url}/${memberId}`).expect(204);
    await other.client.get(`/v1/businesses/${business.id}`).expect(404);
  });

  it('protects the owner', async () => {
    const owner = await register(app);
    const business = await createBusiness(owner.client);
    const url = `/v1/businesses/${business.id}/members`;
    const { body } = await owner.client.get(url);
    await owner.client.delete(`${url}/${body[0].id}`).expect(409);
    await owner.client.patch(`${url}/${body[0].id}`).send({ role: 'STAFF' }).expect(409);
  });
});
