import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TicketInput } from '@dowr/shared';
import * as webPush from 'web-push';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  type NotificationMessage,
  NotificationsService,
  RecipientGone,
} from '../src/notifications/notifications.service.js';
import { PushChannel } from '../src/notifications/push.channel.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { LineService } from '../src/queues/line.service.js';
import { browser, createTestApp, openQueue, register, setPlan, type TestQueue } from './helpers.js';

vi.mock('web-push', async (original) => ({
  ...(await original<typeof webPush>()),
  sendNotification: vi.fn(),
}));

let app: NestExpressApplication;
let db: PrismaService;
const sent: (NotificationMessage & { endpoint: string })[] = [];
beforeAll(async () => {
  ({ app } = await createTestApp());
  db = app.get(PrismaService);
  // Stands in for Google, Mozilla and Apple
  app.get(NotificationsService).register({
    name: 'PUSH',
    send: async (message) => {
      const { endpoint } = JSON.parse(message.to) as { endpoint: string };
      if (endpoint.endsWith('gone')) throw new RecipientGone();
      if (endpoint.endsWith('broken')) throw new Error('service down');
      sent.push({ ...message, endpoint });
    },
  });
});
afterEach(() => sent.splice(0));
afterAll(() => app.close());

const nobody: TicketInput = {
  serviceId: null,
  preferredCounterId: null,
  customerName: null,
  phone: null,
};
const join = (shop: TestQueue) =>
  app.get(LineService).join(shop.queue.id, nobody, { source: 'QR', locale: 'ar' });
const subscribe = (token: string, endpoint = `https://fcm.googleapis.com/fcm/send/${token}`) =>
  browser(app)
    .post(`/v1/public/ticket/${token}/push-subscribe`)
    .send({ endpoint, keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) } });
const serveNext = async (shop: TestQueue) => {
  const { body } = await shop.client
    .post(`/v1/queues/${shop.queue.id}/call-next`)
    .send({ counterId: shop.counterId })
    .expect(200);
  await shop.client.post(`/v1/tickets/${body.ticket.id}/arrived`).expect(200);
};
const logs = (ticketId: string) =>
  db.notificationLog.findMany({ where: { ticketId }, orderBy: { createdAt: 'asc' } });

describe('push alerts', () => {
  it('sends "almost" and "your turn" once each, in the customer\'s language', async () => {
    const shop = await openQueue(app);
    const tickets = [];
    for (let i = 0; i < 5; i++) tickets.push(await join(shop));
    const last = tickets[4]!;
    await subscribe(last.publicToken).expect(204);
    await subscribe(last.publicToken).expect(204); // the page was reloaded
    await serveNext(shop); // 3 ahead
    expect(await logs(last.id)).toEqual([]);
    await serveNext(shop); // 2 ahead
    await expect.poll(() => logs(last.id)).toMatchObject([{ type: 'ALMOST', status: 'SENT' }]);
    await serveNext(shop); // 1 ahead: no second alert
    await serveNext(shop);
    await serveNext(shop); // called
    await expect
      .poll(() => logs(last.id))
      .toMatchObject([{ type: 'ALMOST' }, { type: 'CALLED', status: 'SENT', channel: 'PUSH' }]);
    expect(sent).toHaveLength(2);
    expect(sent[1]).toMatchObject({ title: 'حان دورك!' });
    expect(sent[1]!.url).toBe(`${process.env.PUBLIC_URL}/ar/ticket/${last.publicToken}`);
  });

  it('says nothing to people who join a short line, except when called', async () => {
    const shop = await openQueue(app);
    const tickets = [await join(shop), await join(shop), await join(shop)];
    await subscribe(tickets[2]!.publicToken).expect(204);
    for (let i = 0; i < 3; i++) await serveNext(shop);
    await expect.poll(() => logs(tickets[2]!.id)).toMatchObject([{ type: 'CALLED' }]);
    // "Ring again" is a new call
    const { id } = await join(shop);
    await subscribe((await db.ticket.findUniqueOrThrow({ where: { id } })).publicToken);
    const call = { counterId: shop.counterId };
    await shop.client.post(`/v1/queues/${shop.queue.id}/call-next`).send(call).expect(200);
    await shop.client.post(`/v1/tickets/${id}/recall`).send(call).expect(200);
    await expect.poll(async () => (await logs(id)).length).toBe(2);
  });

  it('never blocks a call when the push service fails, and forgets dead subscriptions', async () => {
    const shop = await openQueue(app);
    const { id, publicToken } = await join(shop);
    const base = 'https://updates.push.services.mozilla.com/';
    await subscribe(publicToken, `${base}broken`).expect(204);
    await subscribe(publicToken, `${base}gone`).expect(204);
    await serveNext(shop);
    await expect
      .poll(async () => (await logs(id)).map(({ status }) => status).sort())
      .toEqual(['FAILED', 'GONE']);
    const left = await db.pushSubscription.findMany({ where: { ticketId: id } });
    expect(left.map(({ endpoint }) => endpoint)).toEqual([`${base}broken`]);
  });

  it('is part of Pro Ultimate, and only talks to real push services', async () => {
    const shop = await openQueue(app);
    const { publicToken } = await join(shop);
    const keyOf = async () =>
      (await browser(app).get(`/v1/public/ticket/${publicToken}`)).body.pushKey;
    expect(await keyOf()).toBe(process.env.VAPID_PUBLIC_KEY);
    for (const endpoint of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.evil.test/x',
      'https://fcm.googleapis.com:8443/x',
      'https://evil.test/?fcm.googleapis.com',
    ]) {
      expect((await subscribe(publicToken, endpoint)).status, endpoint).toBe(400);
    }
    await setPlan(app, shop.businessId, 'FREE');
    expect(await keyOf()).toBeNull();
    await subscribe(publicToken).expect(403);
  });

  it('signs and encrypts messages, and recognises a cancelled permission', async () => {
    const channel = app.get(PushChannel);
    const { publicKey } = webPush.generateVAPIDKeys(); // any valid browser key
    const to = JSON.stringify({
      endpoint: 'https://fcm.googleapis.com/fcm/send/x',
      keys: { p256dh: publicKey, auth: Buffer.alloc(16, 1).toString('base64url') },
    });
    const message = { to, title: 't', body: 'secret text', url: 'u', ttlSeconds: 60 };
    vi.mocked(webPush.sendNotification).mockImplementationOnce(
      async (subscription, payload, options) => {
        const request = webPush.generateRequestDetails(subscription, payload as string, options);
        const headers = request.headers as unknown as Record<string, unknown>;
        expect(headers).toMatchObject({ TTL: 60, Urgency: 'high' });
        expect(headers.Authorization).toMatch(/^vapid t=ey/);
        expect(String(request.body)).not.toContain('secret');
        throw new webPush.WebPushError('gone', 410, {}, '', '');
      },
    );
    await expect(channel.send(message)).rejects.toBeInstanceOf(RecipientGone);
    expect(webPush.sendNotification).toHaveBeenCalledOnce();
  });
});

describe('notes', () => {
  it('are for staff, and part of Pro Ultimate', async () => {
    const shop = await openQueue(app);
    const { id, publicToken } = await join(shop);
    const write = (note: string) => shop.client.patch(`/v1/tickets/${id}/note`).send({ note });
    await write('Allergic to dye').expect(204);
    const { body } = await shop.client.get(`/v1/queues/${shop.queue.id}/live`).expect(200);
    expect(body.waiting[0].note).toBe('Allergic to dye');
    const page = await browser(app).get(`/v1/public/ticket/${publicToken}`).expect(200);
    expect(JSON.stringify(page.body)).not.toContain('Allergic');
    await setPlan(app, shop.businessId, 'FREE');
    await write('More').expect(403);
    await write('').expect(204);
  });
});

describe('poster', () => {
  it('is a PDF for owners and managers of the business only', async () => {
    const shop = await openQueue(app);
    const languages = { languages: ['ar', 'fr', 'en'] };
    await shop.client.patch(`/v1/businesses/${shop.businessId}`).send(languages).expect(200);
    const url = `/v1/businesses/${shop.businessId}/entry-points`;
    const { body } = await shop.client.post(url).send({ type: 'QR', label: 'Door' }).expect(201);
    const poster = await shop.client.get(`${url}/${body.id}/poster.pdf`).buffer(true).expect(200);
    expect(poster.headers['content-type']).toBe('application/pdf');
    expect((poster.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    const stranger = await register(app);
    await stranger.client.get(`${url}/${body.id}/poster.pdf`).expect(404);
    const other = await openQueue(app);
    const mixed = `/v1/businesses/${other.businessId}/entry-points/${body.id}/poster.pdf`;
    await other.client.get(mixed).expect(404);
  });
});
