import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createBusiness, createTestApp, join, newEmail, register, setPlan } from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => {
  ({ app } = await createTestApp());
});
afterAll(() => app.close());

async function admin() {
  const { client, me } = await register(app);
  await app.get(PrismaService).user.update({ where: { id: me.id }, data: { isSuperAdmin: true } });
  return client;
}
const change = { plan: 'PRO', validUntil: null, amountTnd: null, note: null };
const invite = () => ({ name: 'X', email: newEmail(), role: 'STAFF' });

describe('plan limits', () => {
  it('keeps Free to one person, and opens after activation', async () => {
    const [owner, boss] = [await register(app), await admin()];
    const { id } = await createBusiness(owner.client);
    const url = `/v1/businesses/${id}/members`;
    const refused = await owner.client.post(url).send(invite()).expect(403);
    expect(refused.body.error).toMatchObject({
      code: 'PLAN_LIMIT',
      details: { resource: 'members', limit: 1 },
    });
    await boss.post(`/v1/admin/businesses/${id}/plan`).send(change).expect(204);
    await owner.client.post(url).send(invite()).expect(204);
  });

  it('returns to Free when the plan expires, without deleting anyone', async () => {
    const [owner, other] = [await register(app), await register(app)];
    const { id } = await createBusiness(owner.client);
    await setPlan(app, id, 'PRO', new Date(Date.now() + 60_000));
    await join(owner.client, id, other.email, 'STAFF');
    await setPlan(app, id, 'PRO', new Date(Date.now() - 1));
    const { body } = await owner.client.get(`/v1/businesses/${id}`).expect(200);
    expect(body.plan).toBe('FREE');
    await owner.client.post(`/v1/businesses/${id}/members`).send(invite()).expect(403);
    expect((await owner.client.get(`/v1/businesses/${id}/members`)).body).toHaveLength(2);
  });
});

describe('super admin', () => {
  it('is invisible to everyone else', async () => {
    const { client } = await register(app);
    const { id } = await createBusiness(client);
    await client.get('/v1/admin/businesses').expect(404);
    await client.post(`/v1/admin/businesses/${id}/plan`).send(change).expect(404);
    await client.get(`/v1/admin/businesses/${id}/plan-changes`).expect(404);
  });

  it('finds a business, activates and ends a plan, and records everything', async () => {
    const [owner, boss] = [await register(app), await admin()];
    const { id } = await createBusiness(owner.client);
    const validUntil = '2099-01-31T22:59:59.000Z';
    const paid = { plan: 'PRO', validUntil, amountTnd: '490.500', note: 'Cash' };
    const url = `/v1/admin/businesses/${id}`;
    await boss.post(`${url}/plan`).send(paid).expect(204);
    const { body: found } = await boss.get('/v1/admin/businesses').query({ search: owner.email });
    expect(found.items).toMatchObject([
      { id, plan: 'PRO', planUntil: validUntil, ownerEmail: owner.email },
    ]);
    await boss
      .post(`${url}/plan`)
      .send({ ...change, plan: 'FREE' })
      .expect(204);
    const { body: history } = await boss.get(`${url}/plan-changes`).expect(200);
    expect(history).toMatchObject([{ plan: 'FREE' }, paid]);
    const logs = await app.get(PrismaService).auditLog.count({
      where: { businessId: id, action: 'plan.changed' },
    });
    expect(logs).toBe(2);
  });

  it('refuses float amounts and unknown businesses', async () => {
    const boss = await admin();
    const url = '/v1/admin/businesses/unknown/plan';
    await boss
      .post(url)
      .send({ ...change, amountTnd: 49.9 })
      .expect(400);
    await boss.post(url).send(change).expect(404);
  });
});
