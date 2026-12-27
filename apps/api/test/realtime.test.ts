import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { RealtimeService } from '../src/realtime/realtime.service.js';
import {
  type Browser,
  createBusiness,
  createTestApp,
  join,
  openQueue,
  register,
  setPlan,
} from './helpers.js';

let app: NestExpressApplication;
let url: string;
const sockets: Socket[] = [];
beforeAll(async () => {
  ({ app } = await createTestApp());
  await app.listen(0);
  url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
});
afterEach(() => sockets.splice(0).forEach((socket) => socket.disconnect()));
afterAll(() => app.close());

function connect(token?: string) {
  const socket = io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
  sockets.push(socket);
  return socket;
}
const tokenOf = async (client: Browser) =>
  (await client.get('/v1/realtime/token').expect(200)).body.token as string;
const subscribe = (socket: Socket, room: unknown) =>
  socket.timeout(3000).emitWithAck('subscribe', { room });
const next = (socket: Socket, event: string) =>
  new Promise((resolve) => socket.once(event, resolve));

describe('realtime rooms', () => {
  it('gives live updates to members only', async () => {
    const [owner, stranger] = [await register(app), await register(app)];
    const { id } = await createBusiness(owner.client);
    const room = `business:${id}`;
    const mine = connect(await tokenOf(owner.client));
    const others = [connect(await tokenOf(stranger.client)), connect(), connect('forged')];
    expect(await subscribe(mine, room)).toEqual({ ok: true });
    for (const socket of others) expect(await subscribe(socket, room)).toEqual({ ok: false });

    const leaked: unknown[] = [];
    others.forEach((socket) => socket.onAny((event) => leaked.push(event)));
    const received = next(mine, 'test');
    app.get(RealtimeService).emit(room, 'test', { value: 1 });
    expect(await received).toEqual({ value: 1 });
    await Promise.all(others.map((socket) => subscribe(socket, room)));
    expect(leaked).toEqual([]);
  });

  it('refuses unknown and malformed rooms, including private ones', async () => {
    const { client, me } = await register(app);
    const socket = connect(await tokenOf(client));
    for (const room of [`user:${me.id}`, 'queue:1', 'business', null, { a: 1 }]) {
      expect(await subscribe(socket, room)).toEqual({ ok: false });
    }
  });

  it('stops at once when a member is removed or logs out', async () => {
    const [owner, staff] = [await register(app), await register(app)];
    const { id } = await createBusiness(owner.client);
    await setPlan(app, id, 'PRO');
    const memberId = await join(owner.client, id, staff.email, 'STAFF');
    const socket = connect(await tokenOf(staff.client));
    expect(await subscribe(socket, `business:${id}`)).toEqual({ ok: true });
    const events: string[] = [];
    socket.onAny((event: string) => events.push(event));

    await owner.client.delete(`/v1/businesses/${id}/members/${memberId}`).expect(204);
    expect(await subscribe(socket, `business:${id}`)).toEqual({ ok: false });
    app.get(RealtimeService).emit(`business:${id}`, 'secret', {});
    await subscribe(socket, 'x');
    expect(events).toEqual([]);

    const closed = next(socket, 'disconnect');
    await staff.client.post('/v1/auth/logout').expect(204);
    await closed;
  });

  it("doesn't accept the short token as a login", async () => {
    const { client } = await register(app);
    const cookie = `dowr_access=${await tokenOf(client)}`;
    expect((await fetch(`${url}/v1/me`, { headers: { cookie } })).status).toBe(401);
  });
});

describe('live queue', () => {
  it('tells staff and each customer, and shows customers nothing private', async () => {
    const shop = await openQueue(app);
    const [staff, stranger] = [await register(app), await register(app)];
    const memberId = await join(shop.client, shop.businessId, staff.email, 'STAFF');
    const url = `/v1/queues/${shop.queue.id}`;
    const add = (customerName: string) =>
      shop.client.post(`${url}/tickets`).send({ customerName, phone: '' }).expect(201);
    const [first, second] = [(await add('Amina')).body, (await add('Bilel')).body];
    const roomOf = async (id: string) => {
      const { publicToken } = await app
        .get(PrismaService)
        .ticket.findUniqueOrThrow({ where: { id } });
      return `ticket:${publicToken}`;
    };
    const queueRoom = `queue:${shop.queue.id}`;
    const [console, called, waiting, other] = [
      connect(await tokenOf(staff.client)),
      connect(),
      connect(),
      connect(await tokenOf(stranger.client)),
    ];
    expect(await subscribe(console, queueRoom)).toEqual({ ok: true });
    expect(await subscribe(called, await roomOf(first.id))).toEqual({ ok: true });
    expect(await subscribe(waiting, await roomOf(second.id))).toEqual({ ok: true });
    expect(await subscribe(other, queueRoom)).toEqual({ ok: false });
    expect(await subscribe(called, queueRoom)).toEqual({ ok: false });
    // The ticket's id is not secret, so it opens nothing
    expect(await subscribe(other, `ticket:${first.id}`)).toEqual({ ok: false });

    const events = [
      next(console, 'queue:updated'),
      next(called, 'ticket:called'),
      next(waiting, 'ticket:position'),
    ];
    await shop.client.post(`${url}/call-next`).send({ counterId: shop.counterId }).expect(200);
    const [state, mine, position] = await Promise.all(events);
    expect(state).toMatchObject({
      waiting: [{ customerName: 'Bilel' }],
      counters: [{ current: { customerName: 'Amina', status: 'CALLED' } }],
    });
    expect(mine).toMatchObject({ status: 'CALLED', code: '1', counter: '1' });
    expect(position).toMatchObject({ status: 'WAITING', ahead: 0 });
    expect(JSON.stringify([mine, position])).not.toMatch(/Amina|Bilel|name|phone/i);

    // A removed member stops receiving customers' names at once
    const leaked: unknown[] = [];
    console.onAny((event) => leaked.push(event));
    const members = `/v1/businesses/${shop.businessId}/members`;
    await shop.client.delete(`${members}/${memberId}`).expect(204);
    await add('Chiraz');
    expect(await subscribe(console, queueRoom)).toEqual({ ok: false });
    expect(leaked).toEqual([]);
  });
});

describe('notifications', () => {
  it('never throws: sent, failed, too slow, or not available', async () => {
    const service = new NotificationsService();
    const message = { to: 'x', title: 't', body: 'b', url: 'u', ttlSeconds: 60 };
    expect(await service.send('SMS', message)).toBe('UNAVAILABLE');
    service.register({ name: 'SMS', send: async () => {} });
    expect(await service.send('SMS', message)).toBe('SENT');
    service.register({ name: 'SMS', send: () => Promise.reject(new Error('no')) });
    expect(await service.send('SMS', message)).toBe('FAILED');
    service.register({ name: 'SMS', send: () => new Promise(() => {}) });
    expect(await service.send('SMS', message, 20)).toBe('FAILED');
  });
});
