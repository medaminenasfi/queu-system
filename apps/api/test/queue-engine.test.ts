import type { NestExpressApplication } from '@nestjs/platform-express';
import type { LiveQueue, TicketInput } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TicketStatus } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { LineService } from '../src/queues/line.service.js';
import { TimersService } from '../src/queues/timers.service.js';
import { addCounter, createTestApp, openQueue, setPlan, type TestQueue } from './helpers.js';

let app: NestExpressApplication;
let line: LineService;
let db: PrismaService;
beforeAll(async () => {
  ({ app } = await createTestApp());
  [line, db] = [app.get(LineService), app.get(PrismaService)];
});
afterAll(() => app.close());

const nobody: TicketInput = {
  serviceId: null,
  preferredCounterId: null,
  customerName: null,
  phone: null,
};
const join = (shop: TestQueue, input: Partial<TicketInput> = {}, now?: Date, deviceId?: string) =>
  line.join(shop.queue.id, { ...nobody, ...input }, { source: 'QR', now, deviceId });
const callNext = (shop: TestQueue, counterId = shop.counterId) =>
  shop.client.post(`/v1/queues/${shop.queue.id}/call-next`).send({ counterId });
const act = (shop: TestQueue, id: string, action: string, body = {}) =>
  shop.client.post(`/v1/tickets/${id}/${action}`).send(body);
const statusOf = async (id: string) =>
  (await db.ticket.findUniqueOrThrow({ where: { id } })).status;
const live = async (shop: TestQueue) =>
  (await shop.client.get(`/v1/queues/${shop.queue.id}/live`).expect(200)).body as LiveQueue;
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const code = (error: unknown) => (error as { code: string }).code;

describe('numbers', () => {
  it('gives 50 people who join together 50 different consecutive numbers', async () => {
    const shop = await openQueue(app, { settings: { prefix: 'a' } });
    const tickets = await Promise.all(Array.from({ length: 50 }, () => join(shop)));
    const numbers = tickets.map((ticket) => ticket.number).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 50 }, (_, index) => index + 1));
    expect(tickets.find((ticket) => ticket.number === 7)!.displayCode).toBe('A7');
    // The order of the line is the order of the numbers
    expect((await live(shop)).waiting.map((ticket) => ticket.code)).toEqual(
      numbers.map((number) => `A${number}`),
    );
  });

  it('restarts at local midnight, and only then', async () => {
    const shop = await openQueue(app);
    const at = async (time: string) => (await join(shop, {}, new Date(time))).number;
    expect(await at('2027-03-01T22:58:00Z')).toBe(1); // 23:58 in Tunis
    expect(await at('2027-03-01T22:59:59Z')).toBe(2);
    expect(await at('2027-03-01T23:00:00Z')).toBe(1); // 00:00
    expect(await at('2027-03-02T00:30:00Z')).toBe(2); // UTC midnight changes nothing
  });
});

describe('calling', () => {
  it('never gives the same ticket to two counters', async () => {
    const shop = await openQueue(app);
    const counters = [shop.counterId, await addCounter(shop), await addCounter(shop)];
    for (let i = 0; i < 9; i++) await join(shop);
    const called: string[] = [];
    for (let round = 0; round < 3; round++) {
      const answers = await Promise.all(counters.map((id) => callNext(shop, id).expect(200)));
      const tickets = answers.map(({ body }) => body.ticket);
      called.push(...tickets.map((ticket) => ticket.code));
      await Promise.all(tickets.map(({ id }) => act(shop, id, 'arrived').expect(200)));
    }
    expect(new Set(called).size).toBe(9);
    // Nobody was skipped: each round took the first three
    expect(called.slice(0, 3).sort()).toEqual(['1', '2', '3']);
    expect((await callNext(shop).expect(200)).body).toEqual({ ticket: null });
  });

  it('ignores a double tap, and asks about a customer who was called', async () => {
    const shop = await openQueue(app);
    const [first] = [await join(shop), await join(shop)];
    const answers = await Promise.all([callNext(shop), callNext(shop)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const refused = answers.find(({ status }) => status === 409)!;
    expect(refused.body.error).toMatchObject({
      code: 'COUNTER_BUSY',
      details: { ticketId: first!.id, code: '1' },
    });
    expect((await live(shop)).waiting).toHaveLength(1);
  });

  it('closes the served customer, even from another queue of the same counter', async () => {
    const shop = await openQueue(app);
    const { body: other } = await shop.client
      .post(`/v1/businesses/${shop.businessId}/queues`)
      .send({ name: { fr: 'Barbe' }, services: [{ name: { fr: 'Barbe' }, avgMinutes: 10 }] })
      .expect(201);
    expect(other.counterIds).toEqual([shop.counterId]);
    await shop.client.post(`/v1/queues/${other.id}/open`).expect(204);
    const first = await join(shop);
    await line.join(other.id, nobody, { source: 'QR' });
    await callNext(shop).expect(200);
    await act(shop, first.id, 'arrived').expect(200);
    await shop.client
      .post(`/v1/queues/${other.id}/call-next`)
      .send({ counterId: shop.counterId })
      .expect(200);
    expect(await statusOf(first.id)).toBe('SERVED');
  });

  it('keeps people for the person they chose', async () => {
    const shop = await openQueue(app);
    const member = await db.member.findFirstOrThrow({ where: { businessId: shop.businessId } });
    const karim = await addCounter(shop, { label: 'Karim', memberId: member.id });
    const chosen = await join(shop, { preferredCounterId: karim });
    const anyone = await join(shop);
    expect((await callNext(shop)).body.ticket.id).toBe(anyone.id);
    expect((await callNext(shop, karim)).body.ticket.id).toBe(chosen.id);
    // The first counter is not a person
    await expect(join(shop, { preferredCounterId: shop.counterId })).rejects.toMatchObject({
      code: 'VALIDATION',
    });
  });

  it('frees people waiting for someone who went home', async () => {
    const shop = await openQueue(app);
    const member = await db.member.findFirstOrThrow({ where: { businessId: shop.businessId } });
    const karim = await addCounter(shop, { label: 'Karim', memberId: member.id });
    const chosen = await join(shop, { preferredCounterId: karim });
    const url = `/v1/counters/${karim}`;
    await shop.client.patch(url).send({ isActive: false }).expect(200);
    expect((await callNext(shop)).body.ticket.id).toBe(chosen.id);
    const busy = await shop.client
      .patch(`/v1/counters/${shop.counterId}`)
      .send({ isActive: false });
    expect(busy.body.error.code).toBe('COUNTER_IN_USE');
  });
});

describe('statuses', () => {
  const ALL: TicketStatus[] = [
    'WAITING',
    'CALLED',
    'SERVING',
    'SERVED',
    'NO_SHOW',
    'CANCELLED',
    'EXPIRED',
  ];
  /** Action → result per starting status. Missing: refused. Same status: no second effect. */
  const RULES: Record<string, Partial<Record<TicketStatus, TicketStatus>>> = {
    arrived: { CALLED: 'SERVING', SERVING: 'SERVING' },
    served: { CALLED: 'SERVED', SERVING: 'SERVED', SERVED: 'SERVED' },
    'no-show': { CALLED: 'NO_SHOW', NO_SHOW: 'NO_SHOW' },
    recall: { CALLED: 'CALLED', NO_SHOW: 'CALLED' },
    cancel: { WAITING: 'CANCELLED', CALLED: 'CANCELLED', CANCELLED: 'CANCELLED' },
  };

  it.each(Object.keys(RULES))('%s follows the table and refuses the rest', async (action) => {
    const shop = await openQueue(app);
    for (const status of ALL) {
      const { id } = await join(shop);
      const isCalled = status !== 'WAITING';
      await db.ticket.update({
        where: { id },
        data: { status, ...(isCalled && { counterId: shop.counterId, calledAt: new Date() }) },
      });
      const result = await (action === 'cancel'
        ? line.cancel(id).then(
            () => 200,
            (error: { getStatus: () => number }) => error.getStatus(),
          )
        : act(shop, id, action, { counterId: shop.counterId }).then((answer) => answer.status));
      const expected = RULES[action]![status];
      expect(result, `${action} from ${status}`).toBe(expected ? 200 : 409);
      expect(await statusOf(id), `${action} from ${status}`).toBe(expected ?? status);
      await db.ticket.delete({ where: { id } });
    }
  });

  it('brings a no-show back, but never at the expense of someone being called', async () => {
    const shop = await openQueue(app);
    const [first] = [await join(shop), await join(shop)];
    await callNext(shop).expect(200);
    await act(shop, first!.id, 'no-show').expect(200);
    const second = (await callNext(shop).expect(200)).body.ticket;
    const recall = () => act(shop, first!.id, 'recall', { counterId: shop.counterId });
    expect((await recall().expect(409)).body.error.code).toBe('COUNTER_BUSY');
    await act(shop, second.id, 'arrived').expect(200);
    await recall().expect(200);
    expect(await statusOf(second.id)).toBe('SERVED');
    expect((await live(shop)).counters[0]!.current!.code).toBe('1');
  });
});

describe('no-show timer', () => {
  const age = (id: string, minutes: number, coming = false) =>
    db.ticket.update({
      where: { id },
      data: { calledAt: minutesAgo(minutes), ...(coming && { comingAt: new Date() }) },
    });
  const tick = () => app.get(TimersService).noShows();

  it('never touches a customer who arrived', async () => {
    const shop = await openQueue(app);
    const { id } = await join(shop);
    await callNext(shop).expect(200);
    await act(shop, id, 'arrived').expect(200);
    await age(id, 600);
    await tick();
    expect(await line.expireCall(id)).toBe(false);
    expect(await statusOf(id)).toBe('SERVING');
  });

  it('gives the time again, once, to someone who is coming', async () => {
    const shop = await openQueue(app);
    const { id } = await join(shop);
    await callNext(shop).expect(200);
    await age(id, 2.9);
    await tick();
    expect(await statusOf(id)).toBe('CALLED');
    await age(id, 5.9, true);
    await tick();
    expect(await statusOf(id)).toBe('CALLED');
    await age(id, 6.1, true);
    await tick();
    expect(await statusOf(id)).toBe('NO_SHOW');
  });

  it('calls the next customer by itself once, then waits for staff', async () => {
    const shop = await openQueue(app);
    const tickets = [await join(shop), await join(shop), await join(shop)];
    await callNext(shop).expect(200);
    await age(tickets[0]!.id, 4);
    await tick();
    expect(await statusOf(tickets[1]!.id)).toBe('CALLED');
    expect((await live(shop)).counters[0]!.needsAttention).toBe(false);
    await age(tickets[1]!.id, 4);
    await tick();
    expect(await statusOf(tickets[2]!.id)).toBe('WAITING');
    expect((await live(shop)).counters[0]).toMatchObject({ current: null, needsAttention: true });
    await callNext(shop).expect(200);
    expect((await live(shop)).counters[0]!.needsAttention).toBe(false);
  });

  it('can leave the next call to staff', async () => {
    const shop = await openQueue(app, { settings: { autoCallNext: false } });
    const tickets = [await join(shop), await join(shop)];
    await callNext(shop).expect(200);
    await age(tickets[0]!.id, 4);
    await tick();
    expect(await statusOf(tickets[0]!.id)).toBe('NO_SHOW');
    expect(await statusOf(tickets[1]!.id)).toBe('WAITING');
  });
});

describe('end of the day', () => {
  it('expires people still waiting, without counting a no-show', async () => {
    const shop = await openQueue(app);
    const [old, today] = [await join(shop, {}, minutesAgo(26 * 60)), await join(shop)];
    await app.get(TimersService).day();
    expect(await statusOf(old.id)).toBe('EXPIRED');
    expect(await statusOf(today.id)).toBe('WAITING');
  });

  it('closes at closing time, once, and only with Pro Ultimate', async () => {
    const hours = Object.fromEntries(
      ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => [
        day,
        [{ open: '08:00', close: '19:00' }],
      ]),
    );
    const stateAfter = async (shop: TestQueue) => {
      await db.business.update({
        where: { id: shop.businessId },
        data: { openingHours: hours },
      });
      await db.queue.update({
        where: { id: shop.queue.id },
        data: { autoClose: true, openedAt: minutesAgo(25 * 60) },
      });
      await app.get(TimersService).day();
      return (await live(shop)).state;
    };
    const shop = await openQueue(app);
    expect(await stateAfter(shop)).toBe('CLOSED');
    await shop.client.post(`/v1/queues/${shop.queue.id}/open`).expect(204);
    await app.get(TimersService).day();
    expect((await live(shop)).state).toBe('OPEN');
    expect(await stateAfter(await openQueue(app, { plan: 'FREE' }))).toBe('OPEN');
  });
});

describe('who may join', () => {
  it('refuses closed, paused and full queues', async () => {
    const shop = await openQueue(app, { settings: { maxSize: 2 } });
    await Promise.all([join(shop), join(shop)]);
    expect(code(await join(shop).catch((error) => error))).toBe('QUEUE_FULL');
    await setPlan(app, shop.businessId, 'FREE'); // the maximum is a paid feature
    await join(shop);
    await shop.client.post(`/v1/queues/${shop.queue.id}/pause`).expect(204);
    expect(code(await join(shop).catch((error) => error))).toBe('QUEUE_PAUSED');
    const walkIn = shop.client.post(`/v1/queues/${shop.queue.id}/tickets`);
    expect((await walkIn.send({ customerName: 'Mohamed' }).expect(201)).body.code).toBe('4');
    await shop.client.post(`/v1/queues/${shop.queue.id}/close`).expect(204);
    expect(code(await join(shop).catch((error) => error))).toBe('QUEUE_CLOSED');
  });

  it('stops Free at 30 tickets a day, even when they arrive together', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    const results = await Promise.allSettled(Array.from({ length: 33 }, () => join(shop)));
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(30);
    const tomorrow = new Date(Date.now() + 24 * 3600_000);
    expect((await join(shop, {}, tomorrow)).number).toBe(1);
    const walkIn = await shop.client.post(`/v1/queues/${shop.queue.id}/tickets`).send({});
    expect(walkIn.body.error).toMatchObject({
      code: 'PLAN_LIMIT',
      details: { resource: 'ticketsPerDay', limit: 30 },
    });
  });

  it('allows one active ticket per device and per phone', async () => {
    const shop = await openQueue(app, { settings: { phoneRequired: true } });
    expect(code(await join(shop).catch((error) => error))).toBe('VALIDATION');
    const phone = '+21620123456';
    const results = await Promise.allSettled([
      join(shop, { phone }, undefined, 'device-1'),
      join(shop, { phone }, undefined, 'device-2'),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    const { id, deviceId } = await db.ticket.findFirstOrThrow({
      where: { queueId: shop.queue.id },
    });
    const again = join(shop, { phone: '+21620999999' }, undefined, deviceId!);
    expect(code(await again.catch((error) => error))).toBe('ALREADY_IN_QUEUE');
    await line.cancel(id);
    await join(shop, { phone }, undefined, deviceId!);
  });
});
