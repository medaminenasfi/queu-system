import type { NestExpressApplication } from '@nestjs/platform-express';
import type { LiveQueue, QueueSettings, TicketDetails } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addCounter,
  type Browser,
  createTestApp,
  openQueue,
  scan,
  setPlan,
  type TestQueue,
} from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => {
  ({ app } = await createTestApp());
});
afterAll(() => app.close());

async function addQueue(shop: TestQueue, prefix = 'B') {
  const { body } = await shop.client
    .post(`/v1/businesses/${shop.businessId}/queues`)
    .send({
      name: { fr: 'Prélèvement' },
      prefix,
      services: [{ name: { fr: 'Prise de sang' }, avgMinutes: 5 }],
    })
    .expect(201);
  await shop.client.post(`/v1/queues/${body.id}/open`).expect(204);
  return body as QueueSettings;
}
const add = async (shop: TestQueue, queueId = shop.queue.id, body: object = {}) =>
  (await shop.client.post(`/v1/queues/${queueId}/tickets`).send(body).expect(201)).body as {
    id: string;
    code: string;
  };
const call = (shop: TestQueue, queueId = shop.queue.id, counterId = shop.counterId) =>
  shop.client.post(`/v1/queues/${queueId}/call-next`).send({ counterId });
const live = async (client: Browser, queueId: string) =>
  (await client.get(`/v1/queues/${queueId}/live`).expect(200)).body as LiveQueue;
const transfer = (shop: TestQueue, ticketId: string, body: object) =>
  shop.client.post(`/v1/tickets/${ticketId}/transfer`).send(body);

describe('transfer', () => {
  it('moves someone to another queue, before people who arrived later', async () => {
    const shop = await openQueue(app);
    const blood = await addQueue(shop);
    const customer = await scan(app, shop);
    const { publicToken } = (
      await customer
        .post(`/v1/public/queue/${shop.queue.id}/join`)
        .send({ locale: 'fr', customerName: 'Amina' })
        .expect(201)
    ).body;
    await add(shop, blood.id, { customerName: 'Arrived later' });
    const { ticket } = (await call(shop).expect(200)).body;
    await shop.client.post(`/v1/tickets/${ticket.id}/arrived`).expect(200);

    const { body } = await transfer(shop, ticket.id, { serviceId: blood.services[0]!.id });
    expect(body).toMatchObject({ code: 'B2', status: 'WAITING', counterId: null });
    expect((await live(shop.client, blood.id)).waiting.map(({ code }) => code)).toEqual([
      'B2',
      'B1',
    ]);
    // The counter is free, and the same secret link follows the customer
    expect((await live(shop.client, shop.queue.id)).counters[0]!.current).toBeNull();
    const details = (await customer.get(`/v1/public/ticket/${publicToken}`).expect(200))
      .body as TicketDetails;
    expect(details).toMatchObject({
      queueName: { fr: 'Prélèvement' },
      service: { fr: 'Prise de sang' },
      serviceId: blood.services[0]!.id,
      ticket: { code: 'B2', status: 'WAITING', ahead: 0 },
    });
  });

  it('keeps the number inside one queue, and can choose the counter', async () => {
    const shop = await openQueue(app);
    const second = await addCounter(shop);
    const { body: service } = await shop.client
      .post(`/v1/queues/${shop.queue.id}/services`)
      .send({ name: { fr: 'Barbe' }, avgMinutes: 10 })
      .expect(201);
    const { id } = await add(shop, shop.queue.id, { serviceId: shop.serviceId });
    const { body } = await transfer(shop, id, { serviceId: service.id, counterId: second });
    expect(body).toMatchObject({ code: '1', status: 'WAITING' });
    expect((await call(shop).expect(200)).body.ticket).toBeNull(); // waits for the other counter
    const called = await call(shop, shop.queue.id, second).expect(200);
    expect(called.body.ticket.id).toBe(id);
  });

  it('refuses what makes no sense, and other businesses', async () => {
    const shop = await openQueue(app);
    const blood = await addQueue(shop);
    const other = await openQueue(app);
    const { id } = await add(shop, shop.queue.id, { phone: '20 777 111' });
    const serviceId = blood.services[0]!.id;
    await transfer(shop, id, { serviceId: other.serviceId }).expect(400);
    await transfer(shop, id, { serviceId, counterId: other.counterId }).expect(400);
    await transfer(other, id, { serviceId: other.serviceId }).expect(404);

    await add(shop, blood.id, { phone: '20 777 111' });
    const twice = await transfer(shop, id, { serviceId }).expect(409);
    expect(twice.body.error.code).toBe('ALREADY_IN_QUEUE');
    await shop.client.post(`/v1/queues/${blood.id}/close`).expect(204);
    const closed = await transfer(shop, id, { serviceId }).expect(409);
    expect(closed.body.error.code).toBe('QUEUE_CLOSED');
    await setPlan(app, shop.businessId, 'FREE');
    await transfer(shop, id, { serviceId: shop.serviceId }).expect(403);
  });

  it('never loses or doubles anyone when both queues move at the same time', async () => {
    const shop = await openQueue(app);
    const blood = await addQueue(shop);
    const [toBlood, toHair] = [[], []] as { id: string }[][];
    for (let i = 0; i < 6; i++) {
      toBlood!.push(await add(shop));
      toHair!.push(await add(shop, blood.id));
    }
    const results = await Promise.all([
      ...toBlood!.map(({ id }) => transfer(shop, id, { serviceId: blood.services[0]!.id })),
      ...toHair!.map(({ id }) => transfer(shop, id, { serviceId: shop.serviceId })),
    ]);
    expect(results.map(({ status }) => status)).toEqual(Array(12).fill(200));
    const lines = await Promise.all([shop.queue.id, blood.id].map((id) => live(shop.client, id)));
    for (const { waiting } of lines) {
      expect(new Set(waiting.map(({ code }) => code)).size).toBe(6);
    }
  });
});
