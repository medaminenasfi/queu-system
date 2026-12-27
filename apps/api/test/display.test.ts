import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { DisplayDetails, DisplayState } from '@dowr/shared';
import { io, type Socket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  addCounter,
  browser,
  createTestApp,
  join,
  openQueue,
  register,
  setPlan,
  type TestQueue,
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

const link = async (shop: TestQueue) => {
  const { body } = await shop.client.post(`/v1/queues/${shop.queue.id}/display-key`).expect(201);
  return (body.url as string).split('#')[1]!;
};
/** A television: no account, only the link. */
async function television(key: string) {
  const tv = browser(app);
  const { body } = await tv.post('/v1/display/session').send({ key }).expect(200);
  const see = () => tv.get(`/v1/display/${body.queueId}`);
  return { tv, see, state: async () => (await see().expect(200)).body as DisplayDetails };
}
async function watch(room: string) {
  const socket = io(url, { transports: ['websocket'], reconnection: false });
  sockets.push(socket);
  const answer = await socket.timeout(3000).emitWithAck('subscribe', { room });
  return { socket, answer };
}
const customer = { customerName: 'Amina Trabelsi', phone: '20 123 456' };

describe('TV screen', () => {
  it('shows every counter and the next numbers, live, and nothing personal', async () => {
    const shop = await openQueue(app, { settings: { question: { fr: 'Quel modèle ?' } } });
    const second = await addCounter(shop, { label: 'Chaise 2' });
    const { state } = await television(await link(shop));
    const { room } = await state();
    const { socket, answer } = await watch(room);
    expect(answer).toEqual({ ok: true });
    const events: [string, DisplayState][] = [];
    socket.onAny((event: string, payload: DisplayState) => events.push([event, payload]));

    const queueUrl = `/v1/queues/${shop.queue.id}`;
    const first = await shop.client.post(`${queueUrl}/tickets`).send(customer).expect(201);
    await shop.client.patch(`/v1/tickets/${first.body.id}/note`).send({ note: 'Fragile' });
    for (const name of ['Bilel', 'Chiraz']) {
      await shop.client.post(`${queueUrl}/tickets`).send({ customerName: name, phone: '' });
    }
    for (const counterId of [shop.counterId, second]) {
      await shop.client.post(`${queueUrl}/call-next`).send({ counterId }).expect(200);
    }

    const { display } = await state();
    expect(display.counters.map(({ label, code }) => [label, code])).toEqual([
      [expect.any(String), '1'],
      ['Chaise 2', '2'],
    ]);
    expect(display).toMatchObject({ next: ['3'], waiting: 1, state: 'OPEN' });
    await expect.poll(() => events.filter(([name]) => name === 'display:called').length).toBe(2);
    expect(events.at(-1)![1]).toEqual(display);
    const everything = JSON.stringify([await state(), events]);
    for (const secret of ['Amina', 'Trabelsi', '20123456', 'Fragile', 'Bilel', 'modèle']) {
      expect(everything).not.toContain(secret);
    }
  });

  it('stops working when the link is replaced or removed', async () => {
    const shop = await openQueue(app);
    const old = await television(await link(shop));
    const { room } = await old.state();
    const { socket } = await watch(room);
    const closed = new Promise((resolve) => socket.once('disconnect', resolve));
    const current = await television(await link(shop));
    await closed;
    expect((await old.see().expect(401)).body.error.code).toBe('DISPLAY_REVOKED');
    expect((await watch(room)).answer).toEqual({ ok: false });
    await current.see().expect(200);

    await shop.client.delete(`/v1/queues/${shop.queue.id}/display-key`).expect(204);
    await current.see().expect(401);
  });

  it('opens one queue only, for people who have the link', async () => {
    const [shop, other] = [await openQueue(app), await openQueue(app)];
    const { tv } = await television(await link(shop));
    await link(other);
    await tv.get(`/v1/display/${other.queue.id}`).expect(401);
    await browser(app).get(`/v1/display/${shop.queue.id}`).expect(401);
    for (const [key, status] of [
      ['A'.repeat(43), 401],
      ['short', 400],
    ] as const) {
      await browser(app).post('/v1/display/session').send({ key }).expect(status);
    }
  });

  it('is part of Pro Ultimate, and managed by managers', async () => {
    const shop = await openQueue(app);
    const staff = await register(app);
    await join(shop.client, shop.businessId, staff.email, 'STAFF');
    const path = `/v1/queues/${shop.queue.id}/display-key`;
    await staff.client.post(path).expect(403);
    const { see } = await television(await link(shop));
    await setPlan(app, shop.businessId, 'FREE');
    for (const refused of [await see(), await shop.client.post(path)]) {
      expect(refused.status).toBe(403);
      expect(refused.body.error).toMatchObject({
        code: 'PLAN_FEATURE',
        details: { feature: 'display' },
      });
    }
  });
});
