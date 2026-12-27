import { randomInt } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { LiveQueue, PublicQueue, TicketDetails } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  type NotificationMessage,
  NotificationsService,
} from '../src/notifications/notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TimersService } from '../src/queues/timers.service.js';
import {
  type Browser,
  browser,
  createTestApp,
  openQueue,
  scan,
  setPlan,
  type TestQueue,
} from './helpers.js';

let app: NestExpressApplication;
let db: PrismaService;
const sent: NotificationMessage[] = [];
beforeAll(async () => {
  ({ app } = await createTestApp());
  db = app.get(PrismaService);
  app.get(NotificationsService).register({
    name: 'SMS',
    send: async (message) => void sent.push(message),
  });
});
afterAll(() => app.close());

const see = async (customer: Browser, shop: TestQueue) =>
  (await customer.get(`/v1/public/queue/${shop.slug}/${shop.queue.id}`).expect(200))
    .body as PublicQueue;
const join = (customer: Browser, shop: TestQueue, body: object = {}) =>
  customer.post(`/v1/public/queue/${shop.queue.id}/join`).send({ locale: 'fr', ...body });
const checkIn = (customer: Browser, token: string) =>
  customer.post(`/v1/public/ticket/${token}/check-in`);
const live = async (shop: TestQueue) =>
  (await shop.client.get(`/v1/queues/${shop.queue.id}/live`).expect(200)).body as LiveQueue;
const callNext = async (shop: TestQueue) =>
  (
    await shop.client
      .post(`/v1/queues/${shop.queue.id}/call-next`)
      .send({ counterId: shop.counterId })
      .expect(200)
  ).body.ticket as { id: string; status: string };
const statusOf = async (publicToken: string) =>
  (await db.ticket.findUniqueOrThrow({ where: { publicToken } })).status;
const calledAgo = (id: string, minutes: number) =>
  db.ticket.update({
    where: { id },
    data: { calledAt: new Date(Date.now() - minutes * 60_000) },
  });
const tick = () => app.get(TimersService).noShows();
const remoteShop = (settings: object = {}) =>
  openQueue(app, { settings: { allowRemote: true, checkInMin: 10, ...settings } });

describe('joining online', () => {
  it('works without a scan only where the business allows it', async () => {
    const shop = await remoteShop();
    const customer = browser(app);
    expect(await see(customer, shop)).toMatchObject({ canJoin: true, checkInMin: 10 });
    const { body } = await join(customer, shop).expect(201);
    const { body: details } = await customer.get(`/v1/public/ticket/${body.publicToken}`);
    expect((details as TicketDetails).ticket.needsCheckIn).toBe(true);
    expect((await live(shop)).waiting[0]).toMatchObject({ source: 'REMOTE', needsCheckIn: true });

    const closed = await openQueue(app);
    expect(await see(customer, closed)).toMatchObject({ canJoin: false, checkInMin: null });
    expect((await join(customer, closed).expect(403)).body.error.code).toBe('SCAN_FIRST');
    await setPlan(app, shop.businessId, 'FREE');
    expect((await join(browser(app), shop).expect(403)).body.error.code).toBe('SCAN_FIRST');
  });

  it('is not online for people who scan the code', async () => {
    const shop = await remoteShop();
    const customer = await scan(app, shop);
    expect(await see(customer, shop)).toMatchObject({ canJoin: true, checkInMin: null });
    await join(customer, shop).expect(201);
    expect((await live(shop)).waiting[0]).toMatchObject({ source: 'QR', needsCheckIn: false });
  });

  it('checks in with a scan at this door, never from home', async () => {
    const shop = await remoteShop();
    const customer = browser(app);
    const token = (await join(customer, shop).expect(201)).body.publicToken;
    expect((await checkIn(customer, token).expect(403)).body.error.code).toBe('SCAN_FIRST');
    const elsewhere = await scan(app, await openQueue(app));
    await checkIn(elsewhere, token).expect(403);

    const atDoor = await scan(app, shop);
    await checkIn(atDoor, token).expect(204);
    await checkIn(atDoor, token).expect(204); // a second scan changes nothing
    expect((await live(shop)).waiting[0]!.needsCheckIn).toBe(false);
  });

  it('loses the turn after the time set by the business', async () => {
    const shop = await remoteShop({ autoCallNext: false });
    const token = (await join(browser(app), shop).expect(201)).body.publicToken;
    const { id } = await callNext(shop);
    // Longer than the normal 3 minutes, and "I'm coming" doesn't add time
    await browser(app).post(`/v1/public/ticket/${token}/coming`).expect(204);
    await calledAgo(id, 9);
    await tick();
    expect(await statusOf(token)).toBe('CALLED');
    await calledAgo(id, 10.1);
    await tick();
    expect(await statusOf(token)).toBe('NO_SHOW');
  });

  it('gives the normal time again from the moment they check in', async () => {
    const shop = await remoteShop({ autoCallNext: false });
    const token = (await join(browser(app), shop).expect(201)).body.publicToken;
    const { id } = await callNext(shop);
    await calledAgo(id, 9);
    await checkIn(await scan(app, shop), token).expect(204);
    await calledAgo(id, 11);
    await tick();
    expect(await statusOf(token)).toBe('CALLED');
    const { noShowAt } = (await live(shop)).counters[0]!.current!;
    expect(Date.parse(noShowAt!) - Date.now()).toBeGreaterThan(2.8 * 60_000);
    const checkedInAt = new Date(Date.now() - 3.1 * 60_000);
    await db.ticket.update({ where: { id }, data: { checkedInAt } });
    await tick();
    expect(await statusOf(token)).toBe('NO_SHOW');
  });

  it('lets staff check someone in, whose phone opened another browser', async () => {
    const shop = await remoteShop();
    await join(browser(app), shop).expect(201);
    const { id } = (await live(shop)).waiting[0]!;
    await shop.client.post(`/v1/tickets/${id}/check-in`).expect(204);
    expect((await live(shop)).waiting[0]!.needsCheckIn).toBe(false);
  });

  it('tells people to leave in time, not when they are already next', async () => {
    const shop = await remoteShop({ smsAlmost: true });
    await db.business.update({ where: { id: shop.businessId }, data: { smsCredits: 9 } });
    for (let i = 0; i < 3; i++) {
      await shop.client.post(`/v1/queues/${shop.queue.id}/tickets`).send({}).expect(201);
    }
    const phone = `+2162${randomInt(1_000_000, 9_999_999)}`;
    await join(browser(app), shop, { phone }).expect(201);
    await callNext(shop);
    await expect
      // The timers of this app also serve the shops of other test files
      .poll(() => sent.filter(({ to }) => to === phone).map(({ body }) => body))
      .toEqual(['Partez maintenant, puis scannez le code sur place. Numéro 4. Salon Test']);
  });
});

describe('location check', () => {
  const TUNIS = { latitude: 36.8065, longitude: 10.1815 };
  const near = { latitude: 36.8075, longitude: 10.1815, accuracy: 20 }; // about 110 m
  const far = { latitude: 36.8165, longitude: 10.1815, accuracy: 20 }; // about 1.1 km

  it('refuses people who are too far, and stores nothing', async () => {
    const shop = await openQueue(app);
    const update = (body: object) => shop.client.patch(`/v1/queues/${shop.queue.id}`).send(body);
    const refused = await update({ maxDistance: 200 }).expect(409);
    expect(refused.body.error.code).toBe('NO_LOCATION');
    await shop.client
      .patch(`/v1/branches/${shop.queue.branchId}`)
      .send({ location: TUNIS })
      .expect(200);
    await update({ maxDistance: 200 }).expect(200);

    const customer = await scan(app, shop);
    expect((await see(customer, shop)).needsLocation).toBe(true);
    const code = async (body: object) => (await join(customer, shop, body)).body.error?.code;
    expect(await code({})).toBe('LOCATION_REQUIRED');
    expect(await code({ location: far })).toBe('TOO_FAR');
    // Claiming a huge doubt doesn't help
    expect(await code({ location: { ...far, accuracy: 50_000 } })).toBe('TOO_FAR');
    const { publicToken } = (await join(customer, shop, { location: near }).expect(201)).body;
    const ticket = await db.ticket.findUniqueOrThrow({ where: { publicToken } });
    expect(JSON.stringify(ticket)).not.toContain('36.8');
    // Staff add people without it
    await shop.client.post(`/v1/queues/${shop.queue.id}/tickets`).send({}).expect(201);
  });
});
