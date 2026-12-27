import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JobsService } from '../src/jobs/jobs.service.js';
import { ENV } from '../src/config/config.tokens.js';
import {
  addCounter,
  browser,
  createTestApp,
  join,
  openQueue,
  register,
  setPlan,
} from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => {
  ({ app } = await createTestApp());
});
afterAll(() => app.close());

const service = { name: { fr: 'Barbe' }, avgMinutes: 10 };

describe('setup', () => {
  it('starts closed, with a first service and counter, and edits them', async () => {
    const shop = await openQueue(app);
    const url = `/v1/businesses/${shop.businessId}/queues`;
    const { body } = await shop.client.get(url).expect(200);
    expect(body.queues).toMatchObject([
      { name: { fr: 'Coiffure' }, state: 'OPEN', noShowAfterMin: 3, autoCallNext: true },
    ]);
    expect(body.counters).toMatchObject([{ label: '1', queueIds: [shop.queue.id] }]);
    const changes = {
      prefix: 'b',
      maxSize: 20,
      question: { fr: 'Quel modèle ?' },
      noShowAfterMin: 5,
    };
    const { body: updated } = await shop.client
      .patch(`/v1/queues/${shop.queue.id}`)
      .send(changes)
      .expect(200);
    expect(updated).toMatchObject({ ...changes, prefix: 'B' });
    const cleared = await shop.client
      .patch(`/v1/queues/${shop.queue.id}`)
      .send({ question: null })
      .expect(200);
    expect(cleared.body.question).toBeNull();
  });

  it("doesn't open without a service", async () => {
    const shop = await openQueue(app);
    await shop.client.patch(`/v1/services/${shop.serviceId}`).send({ isActive: false }).expect(200);
    const refused = await shop.client.post(`/v1/queues/${shop.queue.id}/open`).expect(409);
    expect(refused.body.error.code).toBe('NO_SERVICE');
  });

  it('applies the Free limits: 1 queue, 1 service, 1 counter, no paid settings', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    const refusals = [
      shop.client
        .post(`/v1/businesses/${shop.businessId}/queues`)
        .send({ name: { fr: 'B' }, services: [service] }),
      shop.client.post(`/v1/queues/${shop.queue.id}/services`).send(service),
      shop.client
        .post(`/v1/businesses/${shop.businessId}/counters`)
        .send({ label: '2', queueIds: [] }),
    ];
    for (const refusal of refusals) {
      expect((await refusal.expect(403)).body.error.code).toBe('PLAN_LIMIT');
    }
    for (const setting of [{ maxSize: 5 }, { question: { fr: 'x' } }, { autoClose: true }]) {
      const { body } = await shop.client.patch(`/v1/queues/${shop.queue.id}`).send(setting);
      expect(body.error.code).toBe('PLAN_FEATURE');
    }
  });

  it('keeps everything when the plan ends, and allows saving unchanged settings', async () => {
    const shop = await openQueue(app, { settings: { maxSize: 5 } });
    await shop.client.post(`/v1/queues/${shop.queue.id}/services`).send(service).expect(201);
    await setPlan(app, shop.businessId, 'PRO', new Date(Date.now() - 1000));
    const saved = await shop.client
      .patch(`/v1/queues/${shop.queue.id}`)
      .send({ maxSize: 5, prefix: 'Z' })
      .expect(200);
    expect(saved.body.services).toHaveLength(2);
    // Switching off and on again counts as adding
    const url = `/v1/services/${shop.serviceId}`;
    await shop.client.patch(url).send({ isActive: false }).expect(200);
    await shop.client.patch(url).send({ isActive: true }).expect(403);
  });
});

describe('access', () => {
  it("never lets one business act on another's queue", async () => {
    const [a, b] = [await openQueue(app), await openQueue(app)];
    const { body: ticket } = await b.client
      .post(`/v1/queues/${b.queue.id}/tickets`)
      .send({ customerName: 'Secret' })
      .expect(201);
    const counterB = { counterId: b.counterId };
    const attempts = [
      a.client.get(`/v1/businesses/${b.businessId}/queues`),
      a.client.get(`/v1/queues/${b.queue.id}/live`),
      a.client.patch(`/v1/queues/${b.queue.id}`).send({ prefix: 'X' }),
      a.client.post(`/v1/queues/${b.queue.id}/close`),
      a.client.post(`/v1/queues/${b.queue.id}/call-next`).send(counterB),
      a.client.post(`/v1/queues/${b.queue.id}/tickets`).send({}),
      a.client.post(`/v1/queues/${b.queue.id}/services`).send(service),
      a.client.patch(`/v1/services/${b.serviceId}`).send({ isActive: false }),
      a.client.patch(`/v1/counters/${b.counterId}`).send({ label: 'X' }),
      ...['arrived', 'served', 'no-show', 'recall'].map((action) =>
        a.client.post(`/v1/tickets/${ticket.id}/${action}`).send(counterB),
      ),
    ];
    for (const attempt of attempts) await attempt.expect(404);
    // Nor mix the two: my queue with their counter, my counter with their queue or member
    await a.client.post(`/v1/queues/${a.queue.id}/call-next`).send(counterB).expect(400);
    const mine = `/v1/counters/${a.counterId}`;
    await a.client
      .patch(mine)
      .send({ queueIds: [b.queue.id] })
      .expect(400);
    await a.client.patch(mine).send({ memberId: 'someone' }).expect(400);
  });

  it('lets staff run the line but not change the setup', async () => {
    const shop = await openQueue(app);
    const staff = await register(app);
    await join(shop.client, shop.businessId, staff.email, 'STAFF');
    const queue = `/v1/queues/${shop.queue.id}`;
    await staff.client.get(`${queue}/live`).expect(200);
    await staff.client.post(`${queue}/pause`).expect(204);
    await staff.client.post(`${queue}/open`).expect(204);
    await staff.client.post(`${queue}/tickets`).send({}).expect(201);
    await staff.client.post(`${queue}/call-next`).send({ counterId: shop.counterId }).expect(200);
    await staff.client.patch(queue).send({ prefix: 'X' }).expect(403);
    await staff.client.patch(`/v1/services/${shop.serviceId}`).send({}).expect(403);
    await staff.client.patch(`/v1/counters/${shop.counterId}`).send({}).expect(403);
  });

  it('needs a login', async () => {
    const shop = await openQueue(app);
    await addCounter(shop);
    await browser(app).get(`/v1/queues/${shop.queue.id}/live`).expect(401);
  });
});

describe('background jobs', () => {
  it('run repeatedly, survive a failure, and restart after Redis is emptied', async () => {
    const jobs = new JobsService(app.get(ENV));
    let runs = 0;
    jobs.every('sometimes-fails', 200, async () => {
      runs += 1;
      if (runs === 1) throw new Error('expected in this test');
    });
    const prefix = `test-${randomUUID()}`;
    jobs.start(prefix, 300);
    await expect.poll(() => runs, { timeout: 10_000 }).toBeGreaterThan(2);

    const redis = app.get(Redis);
    const empty = async () => redis.del(await redis.keys(`${prefix}:*`));
    expect(await empty()).toBeGreaterThan(0);
    const before = runs;
    await expect.poll(() => runs, { timeout: 10_000 }).toBeGreaterThan(before + 2);
    await jobs.onModuleDestroy();
    const after = runs;
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(runs).toBe(after);
    await empty();
  });
});
