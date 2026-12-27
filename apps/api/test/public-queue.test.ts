import type { NestExpressApplication } from '@nestjs/platform-express';
import { JOIN_COOKIE, type PublicQueue, type TicketDetails } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JoinSessionService } from '../src/entry-points/join-session.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  addCounter,
  type Browser,
  browser,
  createTestApp,
  openQueue,
  setPlan,
  type TestQueue,
} from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => {
  ({ app } = await createTestApp());
});
afterAll(() => app.close());

/** A customer who has just scanned a code of the shop, like the web app's /t/ route does it. */
async function scan(shop: TestQueue, type: 'QR' | 'NFC' = 'QR') {
  const { body } = await shop.client
    .post(`/v1/businesses/${shop.businessId}/entry-points`)
    .send({ type, label: 'Door', targetId: shop.queue.id })
    .expect(201);
  const customer = browser(app);
  const code = body.url.split('/').at(-1);
  const scanned = await customer.post(`/v1/public/entry-points/${code}/scan`).expect(200);
  customer.jar.setCookie(`${JOIN_COOKIE}=${scanned.body.joinToken}`);
  return customer;
}
const join = (customer: Browser, shop: TestQueue, body: object = {}) =>
  customer.post(`/v1/public/queue/${shop.queue.id}/join`).send({ locale: 'fr', ...body });
const see = async (customer: Browser, shop: TestQueue) =>
  (await customer.get(`/v1/public/queue/${shop.slug}/${shop.queue.id}`).expect(200))
    .body as PublicQueue;
const ticketOf = async (customer: Browser, token: string) =>
  (await customer.get(`/v1/public/ticket/${token}`).expect(200)).body as TicketDetails;
const act = (customer: Browser, token: string, action: string) =>
  customer.post(`/v1/public/ticket/${token}/${action}`);
const joined = async (shop: TestQueue, body: object = {}) => {
  const customer = await scan(shop);
  const token = (await join(customer, shop, body).expect(201)).body.publicToken as string;
  return { customer, token };
};

describe('joining', () => {
  it('needs a recent scan of this business', async () => {
    const [shop, other] = [await openQueue(app), await openQueue(app)];
    const refused = async (customer: Browser) => {
      expect((await see(customer, shop)).canJoin).toBe(false);
      expect((await join(customer, shop).expect(403)).body.error.code).toBe('SCAN_FIRST');
    };
    await refused(browser(app)); // a copied link
    await refused(await scan(other));
    const late = browser(app);
    const old = new Date(Date.now() - 15 * 60_000 - 1000);
    const session = { businessId: shop.businessId, source: 'QR' } as const;
    const expired = await app.get(JoinSessionService).create(session, old);
    late.jar.setCookie(`${JOIN_COOKIE}=${expired}`);
    await refused(late);

    const customer = await scan(shop, 'NFC');
    expect((await see(customer, shop)).canJoin).toBe(true);
    const { body } = await join(customer, shop).expect(201);
    const where = { publicToken: body.publicToken };
    const ticket = await app.get(PrismaService).ticket.findUniqueOrThrow({ where });
    expect(ticket).toMatchObject({ source: 'NFC', displayCode: '1' });
  });

  it('finds the ticket of this device again instead of giving a second one', async () => {
    const shop = await openQueue(app);
    const { customer, token } = await joined(shop);
    expect((await see(customer, shop)).myTicket).toBe(token);
    expect((await join(customer, shop).expect(409)).body.error.code).toBe('ALREADY_IN_QUEUE');
    expect((await see(await scan(shop), shop)).myTicket).toBeNull();
  });

  it('explains why nobody can join', async () => {
    const shop = await openQueue(app, { settings: { maxSize: 1 } });
    const customer = await scan(shop);
    await joined(shop);
    expect(await see(customer, shop)).toMatchObject({
      blocked: 'FULL',
      waiting: 1,
      waitMinutes: 20,
    });
    await shop.client.post(`/v1/queues/${shop.queue.id}/pause`).expect(204);
    expect((await see(customer, shop)).blocked).toBe('PAUSED');
    await shop.client.post(`/v1/queues/${shop.queue.id}/close`).expect(204);
    expect((await see(customer, shop)).blocked).toBe('CLOSED');
    expect((await join(customer, shop).expect(409)).body.error.code).toBe('QUEUE_CLOSED');
  });

  it("hides the shop's plan when the daily limit is reached", async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    const walkIn = () => shop.client.post(`/v1/queues/${shop.queue.id}/tickets`).send({});
    for (let i = 0; i < 30; i++) await walkIn().expect(201);
    const customer = await scan(shop);
    expect((await see(customer, shop)).blocked).toBe('DAY_FULL');
    expect((await join(customer, shop).expect(409)).body.error.code).toBe('QUEUE_DAY_FULL');
  });

  it('offers people and questions with Pro Ultimate only', async () => {
    const shop = await openQueue(app, { settings: { question: { fr: 'Quel modèle ?' } } });
    const db = app.get(PrismaService);
    const member = await db.member.findFirstOrThrow({ where: { businessId: shop.businessId } });
    const karim = await addCounter(shop, { label: 'Karim', memberId: member.id });
    const customer = await scan(shop);
    expect(await see(customer, shop)).toMatchObject({
      persons: [{ id: karim, label: 'Karim' }],
      question: { fr: 'Quel modèle ?' },
    });
    const body = { preferredCounterId: karim, answer: 'iPhone 13', customerName: 'Amina' };
    const { publicToken } = (await join(customer, shop, body).expect(201)).body;
    const saved = await db.ticket.findUniqueOrThrow({ where: { publicToken } });
    expect(saved).toMatchObject({ preferredCounterId: karim, answer: 'iPhone 13' });

    await setPlan(app, shop.businessId, 'FREE');
    const other = await scan(shop);
    expect(await see(other, shop)).toMatchObject({ persons: [], question: null });
    await join(other, shop, { preferredCounterId: karim }).expect(400);
  });

  it('lists the queues of a business, and never mixes two businesses', async () => {
    const [shop, other] = [await openQueue(app), await openQueue(app)];
    const { body } = await browser(app).get(`/v1/public/queues/${shop.slug}`).expect(200);
    expect(body.queues).toEqual([
      { id: shop.queue.id, name: { fr: 'Coiffure' }, blocked: null, waiting: 0, waitMinutes: 0 },
    ]);
    await browser(app).get(`/v1/public/queue/${shop.slug}/${other.queue.id}`).expect(404);
  });
});

describe('the ticket page', () => {
  it('shows only this ticket, without personal details', async () => {
    const shop = await openQueue(app, { settings: { waitingMessage: { fr: 'Café offert' } } });
    await joined(shop, { customerName: 'Secret One', phone: '20 111 222' });
    const { customer, token } = await joined(shop, { customerName: 'Secret Two' });
    const details = await ticketOf(customer, token);
    expect(details).toMatchObject({
      ticket: { code: '2', status: 'WAITING', ahead: 1, waitMinutes: 20 },
      waitingMessage: { fr: 'Café offert' },
      canDelay: true,
    });
    expect(JSON.stringify(details)).not.toMatch(/Secret|111|customerName|phone/);
    const { id } = await app
      .get(PrismaService)
      .ticket.findUniqueOrThrow({ where: { publicToken: token } });
    await customer.get(`/v1/public/ticket/${id}`).expect(404);
    await act(customer, id, 'cancel').expect(404);
  });

  it('"I am coming" counts once, and only while called', async () => {
    const shop = await openQueue(app);
    const { customer, token } = await joined(shop);
    await act(customer, token, 'coming').expect(409);
    const call = { counterId: shop.counterId };
    await shop.client.post(`/v1/queues/${shop.queue.id}/call-next`).send(call).expect(200);
    await act(customer, token, 'coming').expect(204);
    const first = (await ticketOf(customer, token)).ticket;
    expect(first).toMatchObject({ status: 'CALLED', counter: '1' });
    await act(customer, token, 'coming').expect(204);
    expect((await ticketOf(customer, token)).ticket.comingAt).toBe(first.comingAt);
  });

  it('"more time" lets two people go first, even after a double tap', async () => {
    const shop = await openQueue(app);
    const people = [];
    for (let i = 0; i < 4; i++) people.push(await joined(shop));
    const order = async () => {
      const { body } = await shop.client.get(`/v1/queues/${shop.queue.id}/live`);
      return body.waiting.map((ticket: { code: string }) => ticket.code).join('');
    };
    const [first, second, , fourth] = people;
    const taps = await Promise.all([1, 2].map(() => act(first!.customer, first!.token, 'delay')));
    expect(taps.map(({ status }) => status).sort()).toEqual([204, 429]);
    expect(await order()).toBe('2314');
    await act(second!.customer, second!.token, 'delay').expect(204);
    expect(await order()).toBe('3124');
    // Only one person left behind: move behind that one
    const last = await act(fourth!.customer, fourth!.token, 'delay').expect(409);
    expect(last.body.error.code).toBe('LAST_IN_LINE');
    // People who arrive later stay behind
    await joined(shop);
    expect(await order()).toBe('31245');

    await setPlan(app, shop.businessId, 'FREE');
    const refused = await act(people[2]!.customer, people[2]!.token, 'delay').expect(403);
    expect(refused.body.error.code).toBe('PLAN_FEATURE');
  });

  it('leaving frees the place, and the device may join again', async () => {
    const shop = await openQueue(app);
    const [first, second] = [await joined(shop), await joined(shop)];
    await act(first.customer, first.token, 'cancel').expect(204);
    await act(first.customer, first.token, 'cancel').expect(204);
    expect((await ticketOf(first.customer, first.token)).ticket.status).toBe('CANCELLED');
    expect((await ticketOf(second.customer, second.token)).ticket.ahead).toBe(0);
    await join(first.customer, shop).expect(201);
  });
});
