import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { addMonths, type BillingDetails } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PaymentsService } from '../src/payments/payments.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  browser,
  type Browser,
  createBusiness,
  createTestApp,
  join,
  register,
  setPlan,
} from './helpers.js';

/** Stands in for Konnect, with the fields of its documentation. */
interface KonnectPayment {
  status: string;
  amount: number;
  token: string;
  orderId: string;
}
const payments = new Map<string, KonnectPayment>();
let requests: { key: unknown; body: Record<string, unknown> }[] = [];
let isDown = false;
let konnect: Server;
let app: NestExpressApplication;
let db: PrismaService;

const read = async (request: IncomingMessage) => {
  let text = '';
  for await (const chunk of request) text += String(chunk);
  return JSON.parse(text) as Record<string, unknown>;
};
beforeAll(async () => {
  konnect = createServer((request, response) => {
    void (async () => {
      const answer = (status: number, body: object) =>
        response
          .writeHead(status, { 'content-type': 'application/json' })
          .end(JSON.stringify(body));
      if (isDown) return answer(500, {});
      if (request.method === 'POST' && request.url === '/v2/payments/init-payment') {
        const body = await read(request);
        const ref = `ref-${body.orderId as string}`;
        requests.push({ key: request.headers['x-api-key'], body });
        const { amount, token, orderId } = body as unknown as KonnectPayment;
        payments.set(ref, { status: 'pending', amount, token, orderId });
        return answer(200, { payUrl: `https://pay.test/${ref}`, paymentRef: ref });
      }
      const payment = payments.get(request.url?.split('/').at(-1) ?? '');
      return payment ? answer(200, { payment }) : answer(404, {});
    })();
  });
  await new Promise<void>((resolve) => konnect.listen(0, '127.0.0.1', resolve));
  ({ app } = await createTestApp({
    PAYMENT_PROVIDER: 'konnect',
    KONNECT_API_URL: `http://127.0.0.1:${(konnect.address() as AddressInfo).port}/v2`,
    KONNECT_API_KEY: 'secret-key',
    KONNECT_WALLET_ID: 'wallet',
    PRO_PRICE_TND: 49_500,
  }));
  db = app.get(PrismaService);
});
afterAll(async () => {
  await app.close();
  konnect.close();
});

const start = async (client: Browser, businessId: string, months = 1) => {
  const { body } = await client
    .post(`/v1/businesses/${businessId}/payments`)
    .send({ months })
    .expect(201);
  return (body.url as string).split('/').at(-1)!;
};
const webhook = (ref: string) =>
  browser(app).get('/v1/public/payments/webhook').query({ payment_ref: ref });
const billing = async (client: Browser, businessId: string) =>
  (await client.get(`/v1/businesses/${businessId}/billing`).expect(200)).body as BillingDetails;
async function shop() {
  const { client } = await register(app);
  const { id } = await createBusiness(client);
  return { client, id };
}
const planOf = (id: string) => db.business.findUniqueOrThrow({ where: { id } });
const pay = (ref: string) => (payments.get(ref)!.status = 'completed');
const near = (date: Date | null, expected: Date) =>
  expect(Math.abs(date!.getTime() - expected.getTime())).toBeLessThan(60_000);

describe('paying online', () => {
  it('activates the plan once, even when the webhook comes many times at once', async () => {
    const { client, id } = await shop();
    requests = [];
    const ref = await start(client, id);
    expect(requests).toMatchObject([
      {
        key: 'secret-key',
        body: { receiverWalletId: 'wallet', amount: 49_500, token: 'TND', type: 'immediate' },
      },
    ]);
    expect(requests[0]!.body.webhook).toMatch(/\/v1\/public\/payments\/webhook$/);
    expect(await billing(client, id)).toMatchObject({
      prices: { month: '49.500', year: '495.000' },
      pending: { amountTnd: '49.500' },
      changes: [],
    });

    pay(ref);
    await Promise.all(Array.from({ length: 8 }, () => webhook(ref).expect(200)));
    await webhook(ref).expect(200);
    const { plan, planUntil } = await planOf(id);
    expect(plan).toBe('PRO');
    near(planUntil, addMonths(new Date(), 1));
    const after = await billing(client, id);
    expect(after.pending).toBeNull();
    expect(after.changes).toHaveLength(1);
    expect(after.changes[0]).toMatchObject({ plan: 'PRO', amountTnd: '49.500' });
    // The reference is for Dowr's team
    expect(JSON.stringify(after)).not.toContain(ref);
  });

  it('believes the payment service, not the webhook', async () => {
    const { client, id } = await shop();
    const ref = await start(client, id);
    await webhook(ref).expect(200);
    await webhook('unknown').expect(200);
    expect((await planOf(id)).plan).toBe('FREE');
    const good = { ...payments.get(ref)!, status: 'completed' };
    for (const wrong of [{ amount: 1 }, { token: 'EUR' }, { orderId: 'other' }]) {
      payments.set(ref, { ...good, ...wrong });
      await webhook(ref).expect(200);
      expect((await planOf(id)).plan).toBe('FREE');
    }
  });

  it('adds a year after the days already paid', async () => {
    const { client, id } = await shop();
    const until = new Date(Date.now() + 10 * 24 * 3600_000);
    await setPlan(app, id, 'PRO', until);
    const ref = await start(client, id, 12);
    expect(payments.get(ref)!.amount).toBe(495_000);
    pay(ref);
    const { body } = await client.post(`/v1/businesses/${id}/payments/check`).expect(200);
    expect(body.changes).toHaveLength(1);
    expect((await planOf(id)).planUntil).toEqual(addMonths(until, 12));
  });

  it('starts from today when the plan had expired', async () => {
    const { client, id } = await shop();
    await setPlan(app, id, 'PRO', new Date(Date.now() - 90 * 24 * 3600_000));
    pay(await start(client, id));
    await client.post(`/v1/businesses/${id}/payments/check`).expect(200);
    near((await planOf(id)).planUntil, addMonths(new Date(), 1));
  });

  it('finds a payment whose webhook never came, even a day late', async () => {
    const { client, id } = await shop();
    const ref = await start(client, id);
    await db.payment.update({
      where: { ref },
      data: { createdAt: new Date(Date.now() - 25 * 3600_000) },
    });
    const service = app.get(PaymentsService);
    await service.checkPending();
    expect(await db.payment.findUnique({ where: { ref } })).toMatchObject({ status: 'EXPIRED' });
    pay(ref);
    await webhook(ref).expect(200);
    expect((await planOf(id)).plan).toBe('PRO');

    const second = await shop();
    const other = await start(second.client, second.id);
    await db.payment.update({
      where: { ref: other },
      data: { createdAt: new Date(Date.now() - 120_000) },
    });
    pay(other);
    await service.checkPending();
    expect((await planOf(second.id)).plan).toBe('PRO');
  });

  it('offers the same link again instead of a second payment', async () => {
    const { client, id } = await shop();
    const ref = await start(client, id);
    expect(await start(client, id)).toBe(ref);
    expect(await start(client, id, 12)).not.toBe(ref);
  });

  it('says so when the payment service does not answer', async () => {
    const { client, id } = await shop();
    isDown = true;
    const { body } = await client
      .post(`/v1/businesses/${id}/payments`)
      .send({ months: 1 })
      .expect(502);
    isDown = false;
    expect(body.error.code).toBe('PAYMENT_UNAVAILABLE');
    expect((await billing(client, id)).pending).toBeNull();
  });

  it('refuses a plan without an end date, other periods, and everyone but the owner', async () => {
    const { client, id } = await shop();
    const url = `/v1/businesses/${id}/payments`;
    await client.post(url).send({ months: 2 }).expect(400);
    await setPlan(app, id, 'PRO');
    await client.post(url).send({ months: 1 }).expect(409);
    expect((await billing(client, id)).prices).toBeNull();
    const [manager, stranger] = [await register(app), await register(app)];
    await join(client, id, manager.email, 'MANAGER');
    await manager.client.post(url).send({ months: 1 }).expect(403);
    await manager.client.get(`/v1/businesses/${id}/billing`).expect(403);
    await stranger.client.post(url).send({ months: 1 }).expect(404);
    await stranger.client.get(`/v1/test-payments/x`).expect(404);
  });
});

describe('settings', () => {
  it('keeps payments off without a provider', async () => {
    const { app: plain } = await createTestApp({ PAYMENT_PROVIDER: undefined });
    const { client } = await register(plain);
    const { id } = await createBusiness(client);
    await client.post(`/v1/businesses/${id}/payments`).send({ months: 1 }).expect(409);
    expect((await billing(client, id)).prices).toBeNull();
    await plain.close();
  });

  it('never starts a real site with pretend payments', async () => {
    const env = { PAYMENT_PROVIDER: 'test', APP_URL: 'https://app.example.com' } as const;
    await expect(createTestApp(env)).rejects.toThrow('PAYMENT_PROVIDER=test');
  });
});
