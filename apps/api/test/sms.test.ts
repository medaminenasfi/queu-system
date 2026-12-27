import type { NestExpressApplication } from '@nestjs/platform-express';
import type { CreditDetails, TicketInput } from '@dowr/shared';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  type NotificationMessage,
  NotificationsService,
} from '../src/notifications/notifications.service.js';
import { CreditsService } from '../src/plans/credits.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { LineService } from '../src/queues/line.service.js';
import { createTestApp, openQueue, register, setPlan, type TestQueue } from './helpers.js';

let app: NestExpressApplication;
let db: PrismaService;
let sent: NotificationMessage[] = [];
let isBroken = false;
let onWhatsapp: NotificationMessage[] = [];
let hasWhatsapp = true;
beforeAll(async () => {
  ({ app } = await createTestApp());
  db = app.get(PrismaService);
  const notifications = app.get(NotificationsService);
  // Stands in for the SMS provider
  notifications.register({
    name: 'SMS',
    send: async (message) => {
      if (isBroken) throw new Error('refused');
      sent.push(message);
    },
  });
  notifications.register({
    name: 'WHATSAPP',
    send: async (message) => {
      if (!hasWhatsapp) throw new Error('refused');
      onWhatsapp.push(message);
    },
  });
  notifications.register({ name: 'PUSH', send: async () => {} });
});
afterEach(() => {
  sent = [];
  isBroken = false;
  onWhatsapp = [];
  hasWhatsapp = true;
});
afterAll(() => app.close());

const customer: TicketInput = {
  serviceId: null,
  preferredCounterId: null,
  customerName: null,
  phone: '+21620123456',
};
async function smsShop(credits: number) {
  const shop = await openQueue(app, { settings: { smsAlmost: true, smsCalled: true } });
  await db.business.update({ where: { id: shop.businessId }, data: { smsCredits: credits } });
  return shop;
}
const add = (shop: TestQueue, phone: string | null = customer.phone) =>
  app.get(LineService).join(shop.queue.id, { ...customer, phone }, { source: 'QR' });
const callNext = (shop: TestQueue) =>
  shop.client
    .post(`/v1/queues/${shop.queue.id}/call-next`)
    .send({ counterId: shop.counterId })
    .expect(200);
const credits = async (shop: TestQueue) =>
  (await shop.client.get(`/v1/businesses/${shop.businessId}/credits`).expect(200))
    .body as CreditDetails;
const logs = (ticketId: string) =>
  db.notificationLog.findMany({ where: { ticketId, channel: 'SMS' } });

describe('SMS alerts', () => {
  it('reaches a customer by phone, for one credit each time', async () => {
    const shop = await smsShop(5);
    await add(shop, null);
    for (let i = 0; i < 2; i++) await add(shop, `+2162000000${i}`);
    const last = await add(shop);
    await callNext(shop); // the last one now has 2 people ahead
    await expect.poll(() => sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: customer.phone,
      body: 'Votre tour approche, numéro 4. Salon Test',
    });
    await expect.poll(() => logs(last.id)).toHaveLength(1);
    expect(await credits(shop)).toMatchObject({
      balance: 4,
      available: true,
      inUse: true,
      entries: [{ delta: -1, balance: 4, reason: 'SMS' }],
    });
  });

  it('is not used when a free notification got through, or when it is switched off', async () => {
    const shop = await smsShop(5);
    const ticket = await add(shop);
    await db.pushSubscription.create({
      data: { ticketId: ticket.id, endpoint: 'https://push', keys: {} },
    });
    await callNext(shop);
    await expect
      .poll(() => db.notificationLog.count({ where: { ticketId: ticket.id, channel: 'PUSH' } }))
      .toBe(1);

    const quiet = await smsShop(5);
    await quiet.client.patch(`/v1/queues/${quiet.queue.id}`).send({ smsCalled: false }).expect(200);
    await add(quiet);
    await callNext(quiet);
    const free = await smsShop(5);
    await add(free);
    await setPlan(app, free.businessId, 'FREE');
    await callNext(free);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(sent).toEqual([]);
    for (const each of [shop, quiet, free]) expect((await credits(each)).balance).toBe(5);
  });

  it('never blocks a call when it fails, and gives the credit back', async () => {
    const shop = await smsShop(1);
    const ticket = await add(shop);
    isBroken = true;
    expect((await callNext(shop)).body.ticket.status).toBe('CALLED');
    await expect.poll(() => logs(ticket.id)).toMatchObject([{ status: 'FAILED', type: 'CALLED' }]);
    expect(await credits(shop)).toMatchObject({
      balance: 1,
      entries: [
        { delta: 1, reason: 'REFUND' },
        { delta: -1, reason: 'SMS' },
      ],
    });
  });

  it('never spends more credits than there are, even at the same moment', async () => {
    const shop = await smsShop(5);
    const service = app.get(CreditsService);
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => service.spend(shop.businessId, `ticket-${i}`, 'SMS')),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
    const { balance, entries } = await credits(shop);
    expect(balance).toBe(0);
    expect(entries.map((entry) => entry.balance).sort()).toEqual([0, 1, 2, 3, 4]);
    await add(shop);
    await callNext(shop);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(sent).toEqual([]);
  });
});

describe('credit packs', () => {
  it('are added by the super admin only, and recorded', async () => {
    const shop = await smsShop(0);
    const url = `/v1/admin/businesses/${shop.businessId}/credits`;
    const pack = { credits: 100, amountTnd: '15.000', note: 'Cash' };
    await shop.client.post(url).send(pack).expect(404);
    const { client: boss, me } = await register(app);
    await db.user.update({ where: { id: me.id }, data: { isSuperAdmin: true } });
    await boss.post(url).send(pack).expect(204);
    const fix = { credits: -30, amountTnd: null, note: null };
    await boss.post(url).send(fix).expect(204);
    const tooMuch = await boss
      .post(url)
      .send({ ...fix, credits: -71 })
      .expect(409);
    expect(tooMuch.body.error.code).toBe('NOT_ENOUGH_CREDITS');
    await boss
      .post(url)
      .send({ ...fix, credits: 0 })
      .expect(400);
    const { balance, entries } = await credits(shop);
    expect([balance, entries.map(({ delta, reason }) => [delta, reason])]).toEqual([
      70,
      [
        [-30, 'CORRECTION'],
        [100, 'PACK'],
      ],
    ]);
    const where = { businessId: shop.businessId, action: 'credits.changed' };
    expect(await db.auditLog.count({ where })).toBe(2);
  });
});

describe('changing the order', () => {
  const order = async (shop: TestQueue) => {
    const { body } = await shop.client.get(`/v1/queues/${shop.queue.id}/live`).expect(200);
    return (body.waiting as { code: string }[]).map(({ code }) => code).join('');
  };
  const fill = async (shop: TestQueue, count: number) => {
    const tickets = [];
    for (let i = 0; i < count; i++) tickets.push((await add(shop, null)).id);
    return tickets as [string, string, string, string, string];
  };

  it('moves people and gives priority, and records who did it', async () => {
    const shop = await openQueue(app);
    const [one, , three, four, five] = await fill(shop, 5);
    const act = (id: string, action: string, body: object, status = 204) =>
      shop.client.post(`/v1/tickets/${id}/${action}`).send(body).expect(status);
    await act(five, 'move', { afterId: one });
    expect(await order(shop)).toBe('15234');
    await act(four, 'move', { afterId: null });
    expect(await order(shop)).toBe('41523');
    await act(four, 'move', { afterId: three });
    expect(await order(shop)).toBe('15234');
    await act(three, 'priority', { isPriority: true });
    expect(await order(shop)).toBe('31524');
    // Dropped among people with priority: becomes one of them
    await act(five, 'move', { afterId: three });
    expect(await order(shop)).toBe('35124');
    await act(three, 'priority', { isPriority: false });
    expect(await order(shop)).toBe('51234');

    await callNext(shop);
    await act(five, 'move', { afterId: null }, 409);
    await act(one, 'move', { afterId: five }, 409);
    const where = { businessId: shop.businessId, action: { startsWith: 'ticket.' } };
    expect(await db.auditLog.count({ where })).toBe(6);
  });

  it('is part of Pro Ultimate and closed to other shops', async () => {
    const [shop, other] = [await openQueue(app, { plan: 'FREE' }), await openQueue(app)];
    const [one] = await fill(shop, 2);
    const url = `/v1/tickets/${one}`;
    await shop.client.post(`${url}/priority`).send({ isPriority: true }).expect(403);
    await shop.client.post(`${url}/move`).send({ afterId: null }).expect(403);
    await other.client.post(`${url}/priority`).send({ isPriority: true }).expect(404);
    await shop.client.patch(`/v1/queues/${shop.queue.id}`).send({ smsCalled: true }).expect(403);
  });
});

describe('WhatsApp alerts', () => {
  const whatsappShop = async () => {
    const shop = await smsShop(5);
    const url = `/v1/queues/${shop.queue.id}`;
    await shop.client.patch(url).send({ useWhatsapp: true }).expect(200);
    return shop;
  };

  it('uses an approved text, and no SMS', async () => {
    const shop = await whatsappShop();
    await add(shop);
    await callNext(shop);
    await expect.poll(() => onWhatsapp).toHaveLength(1);
    expect(onWhatsapp[0]!.template).toEqual({
      name: 'dowr_called',
      locale: 'fr',
      values: ['1, 1', 'Salon Test'],
    });
    await expect
      .poll(async () => (await credits(shop)).entries)
      .toMatchObject([{ delta: -1, balance: 4, reason: 'WHATSAPP' }]);
    expect(sent).toHaveLength(0);
  });

  it('falls back to SMS, for one credit in total', async () => {
    hasWhatsapp = false;
    const shop = await whatsappShop();
    await add(shop);
    await callNext(shop);
    await expect.poll(() => sent).toHaveLength(1);
    expect((await credits(shop)).entries.map(({ reason }) => reason)).toEqual([
      'SMS',
      'REFUND',
      'WHATSAPP',
    ]);
    expect((await credits(shop)).balance).toBe(4);
  });
});
