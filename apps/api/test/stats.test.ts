import type { NestExpressApplication } from '@nestjs/platform-express';
import type { FeedbackItem, StatsDay, StatsHour, StatsOverview } from '@dowr/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { serviceDate } from '../src/queues/live.service.js';
import { PrivacyService } from '../src/queues/privacy.service.js';
import {
  browser,
  createTestApp,
  join,
  openQueue,
  register,
  setPlan,
  type TestQueue,
} from './helpers.js';

const DAY_MS = 24 * 3600 * 1000;
let app: NestExpressApplication;
let db: PrismaService;
beforeAll(async () => {
  ({ app } = await createTestApp());
  db = app.get(PrismaService);
});
afterAll(() => app.close());

let number = 1000;
/** A finished visit `daysAgo` days ago: joined at 10:15 in Tunis, called after `wait` minutes. */
async function visit(
  shop: TestQueue,
  daysAgo: number,
  wait: number | null,
  data: Partial<Prisma.TicketUncheckedCreateInput> = {},
) {
  const queue = await db.queue.findUniqueOrThrow({
    where: { id: shop.queue.id },
    include: { business: true, branch: true },
  });
  const day = new Date(serviceDate(queue).getTime() - daysAgo * DAY_MS);
  const joinedAt = new Date(day.getTime() + (9 * 60 + 15) * 60_000); // Tunis is UTC+1
  number += 1;
  return db.ticket.create({
    data: {
      queueId: shop.queue.id,
      serviceId: shop.serviceId,
      serviceDate: day,
      number,
      displayCode: String(number),
      status: 'SERVED',
      source: 'QR',
      sortKey: number,
      publicToken: `token-${shop.queue.id}-${number}`,
      joinedAt,
      calledAt: wait === null ? null : new Date(joinedAt.getTime() + wait * 60_000),
      ...data,
    },
  });
}
const get = async <T>(shop: TestQueue, path: string, status = 200) =>
  (await shop.client.get(`/v1/businesses/${shop.businessId}/${path}`).expect(status)).body as T;

describe('statistics', () => {
  it('counts the right visits, waits and hours', async () => {
    const [shop, other] = [await openQueue(app), await openQueue(app)];
    await visit(other, 0, 500);
    await visit(shop, 0, 10, { platform: 'IOS' });
    await visit(shop, 0, 20, { platform: 'IOS', status: 'NO_SHOW' });
    await visit(shop, 0, null, { platform: 'ANDROID', status: 'CANCELLED' });
    await visit(shop, 0, null, { status: 'EXPIRED' });
    await visit(shop, 6, 40, { platform: 'ANDROID' });
    await visit(shop, 7, 90);
    await visit(shop, 29, 60);
    await visit(shop, 30, 999);

    const today = await get<StatsOverview>(shop, 'stats/overview');
    expect(today).toEqual({
      served: 1,
      details: {
        tickets: 4,
        waitMinutes: 15,
        noShows: 1,
        noShowRate: 0.5,
        left: 1,
        platforms: [
          { platform: 'ANDROID', tickets: 1, noShows: 0 },
          { platform: 'IOS', tickets: 2, noShows: 1 },
        ],
      },
    });
    expect((await get<StatsOverview>(shop, 'stats/overview?range=7d')).served).toBe(2);
    expect((await get<StatsOverview>(shop, 'stats/overview?range=30d')).served).toBe(4);

    const days = await get<StatsDay[]>(shop, 'stats/wait-times?range=7d');
    expect(days.map(({ served, waitMinutes }) => [served, waitMinutes])).toEqual([
      [1, 40],
      ...Array<[number, null]>(5).fill([0, null]),
      [1, 15],
    ]);
    const hours = await get<StatsHour[]>(shop, 'stats/heatmap?range=7d');
    expect(hours.reduce((sum, { tickets }) => sum + tickets, 0)).toBe(5);
    expect(new Set(hours.map(({ hour }) => hour))).toEqual(new Set([10]));
    const weekday = (new Date(days.at(-1)!.date).getUTCDay() + 6) % 7;
    expect(hours.find(({ day }) => day === weekday)?.tickets).toBe(4);
    await get(shop, 'stats/overview?range=year', 400);
  });

  it('gives Free the number served today, and staff nothing', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    await visit(shop, 0, 10);
    expect(await get(shop, 'stats/overview')).toEqual({ served: 1, details: null });
    for (const path of ['overview?range=7d', 'wait-times', 'heatmap']) {
      await get(shop, `stats/${path}`, 403);
    }
    await get(shop, 'feedback', 403);
    await setPlan(app, shop.businessId, 'PRO');
    const staff = await register(app);
    await join(shop.client, shop.businessId, staff.email, 'STAFF');
    for (const path of ['stats/overview', 'feedback']) {
      await staff.client.get(`/v1/businesses/${shop.businessId}/${path}`).expect(403);
    }
  });
});

describe('after the visit', () => {
  const reviewUrl = 'https://g.page/r/abc/review';
  it('offers the review and private feedback to every served customer', async () => {
    const shop = await openQueue(app);
    const patch = (body: object) =>
      shop.client.patch(`/v1/businesses/${shop.businessId}`).send(body);
    for (const googleReviewUrl of ['https://evil.example/google.com', 'http://g.page/r/a', 'x']) {
      await patch({ googleReviewUrl }).expect(400);
    }
    await patch({ googleReviewUrl: reviewUrl }).expect(200);
    const waiting = await visit(shop, 0, null, { status: 'NO_SHOW' });
    const send = (token: string, body: object) =>
      browser(app).post(`/v1/public/ticket/${token}/feedback`).send(body);
    await send(waiting.publicToken, { rating: 5 }).expect(409);

    // The answer never depends on what the customer thinks
    for (const body of [{ rating: 1, comment: 'Trop long' }, { rating: 5 }]) {
      const { publicToken } = await visit(shop, 0, 5, { customerName: 'Amina' });
      const see = async () =>
        (await browser(app).get(`/v1/public/ticket/${publicToken}`).expect(200)).body.thanks;
      expect(await see()).toEqual({ reviewUrl, feedbackSent: false });
      await send(publicToken, {}).expect(400);
      await send(publicToken, { rating: 6 }).expect(400);
      await send(publicToken, body).expect(204);
      expect((await send(publicToken, body).expect(409)).body.error.code).toBe('ALREADY_SENT');
      expect(await see()).toEqual({ reviewUrl, feedbackSent: true });
    }
    const list = await get<FeedbackItem[]>(shop, 'feedback');
    expect(list.map(({ rating, comment }) => [rating, comment])).toEqual([
      [5, null],
      [1, 'Trop long'],
    ]);
    expect(JSON.stringify(list)).not.toContain('Amina');
  });

  it('is part of Pro Ultimate, like colours', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    const { publicToken } = await visit(shop, 0, 5);
    const ticket = async () =>
      (await browser(app).get(`/v1/public/ticket/${publicToken}`).expect(200)).body;
    expect((await ticket()).thanks).toBeNull();
    await browser(app)
      .post(`/v1/public/ticket/${publicToken}/feedback`)
      .send({ rating: 5 })
      .expect(403);

    const patch = (body: object) =>
      shop.client.patch(`/v1/businesses/${shop.businessId}`).send(body);
    await patch({ themeColor: '#7a1f5c' }).expect(403);
    await patch({ googleReviewUrl: reviewUrl }).expect(403);
    await setPlan(app, shop.businessId, 'PRO');
    // White text would be unreadable
    expect((await patch({ themeColor: '#ffe100' }).expect(400)).body.error.details.fields).toEqual({
      themeColor: 'colorLight',
    });
    await patch({ themeColor: '#7A1F5C' }).expect(200);
    expect((await ticket()).business.color).toBe('#7a1f5c');
    await setPlan(app, shop.businessId, 'FREE');
    expect((await ticket()).business.color).toBeNull();
    // Saving the form again without a change still works
    await patch({ name: 'Nouveau nom', themeColor: '#7a1f5c' }).expect(200);
  });

  it('shows the owner how much of the plan is used', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    await visit(shop, 0, 5);
    await visit(shop, 1, 5);
    expect(await get(shop, 'usage')).toEqual({
      branches: 1,
      queues: 1,
      services: 1,
      counters: 1,
      members: 1,
      ticketsPerDay: 1,
    });
  });
});

describe('30-day retention', () => {
  it('erases personal data and keeps the numbers', async () => {
    const shop = await openQueue(app);
    const personal = {
      customerName: 'Amina',
      phone: '+21620123456',
      deviceId: 'device',
      answer: 'iPhone 12',
      note: 'Fragile',
    };
    const extras = {
      ...personal,
      pushSubscriptions: { create: { endpoint: 'https://push', keys: {} } },
    };
    const [old, recent] = [await visit(shop, 31, 10), await visit(shop, 28, 10)];
    for (const { id } of [old, recent]) {
      await db.ticket.update({ where: { id }, data: extras });
    }
    const createdAt = new Date(Date.now() - 31 * DAY_MS);
    await db.feedback.create({
      data: { ticketId: old.id, rating: 2, comment: 'Je suis Amina', createdAt },
    });
    await db.feedback.create({ data: { ticketId: recent.id, rating: 4, comment: 'Bien' } });

    const privacy = app.get(PrivacyService);
    await privacy.anonymise();
    const include = { pushSubscriptions: true, feedback: true } as const;
    const read = (id: string) => db.ticket.findUniqueOrThrow({ where: { id }, include });
    const erased = await read(old.id);
    expect(erased).toMatchObject({
      ...Object.fromEntries(Object.keys(personal).map((key) => [key, null])),
      status: 'SERVED',
      calledAt: old.calledAt,
      pushSubscriptions: [],
      feedback: { rating: 2, comment: null },
    });
    expect(erased.anonymizedAt).not.toBeNull();
    expect(await read(recent.id)).toMatchObject({
      ...personal,
      anonymizedAt: null,
      pushSubscriptions: [{ endpoint: 'https://push' }],
      feedback: { comment: 'Bien' },
    });

    // A note written later on an old ticket is erased too
    await shop.client.patch(`/v1/tickets/${old.id}/note`).send({ note: 'Amina' }).expect(204);
    await privacy.anonymise();
    expect((await read(old.id)).note).toBeNull();
  });
});

describe('team and export', () => {
  it('counts the work of each person', async () => {
    const shop = await openQueue(app);
    const member = await db.member.findFirstOrThrow({ where: { businessId: shop.businessId } });
    const called = new Date();
    const finishedAt = new Date(called.getTime() + 12 * 60_000);
    const work = { handledById: member.id, startedAt: called, finishedAt };
    await visit(shop, 0, 5, work);
    await visit(shop, 0, 5, { ...work, status: 'NO_SHOW' });
    await visit(shop, 0, 5, { status: 'NO_SHOW' }); // called automatically
    await visit(shop, 3, 5, work);
    expect(await get(shop, 'stats/staff')).toEqual([
      { id: member.id, name: 'Test', served: 1, noShows: 1, serviceMinutes: 12 },
      { id: null, name: null, served: 0, noShows: 1, serviceMinutes: null },
    ]);
    const other = await get<unknown[]>(shop, 'stats/staff?branch=another');
    expect(other).toEqual([]);
  });

  it('exports a file without personal data, safe to open in a spreadsheet', async () => {
    const shop = await openQueue(app);
    const name = { fr: '=HYPERLINK("http://x")' };
    await shop.client.patch(`/v1/services/${shop.serviceId}`).send({ name }).expect(200);
    const personal = { customerName: 'Amina Trabelsi', phone: '+21620123456', note: 'Fragile' };
    await visit(shop, 0, 5, personal);
    const url = `/v1/businesses/${shop.businessId}/stats/export?range=7d`;
    const { text, headers } = await shop.client.get(url).expect(200);
    expect(headers['content-disposition']).toContain('dowr-7d.csv');
    const [header, row] = text.split('\r\n');
    expect(header).toMatch(/^\uFEFFDate;Numéro;Lieu;/);
    expect(row).toContain(`"'=HYPERLINK(""http://x"")";SERVED;QR;10:15;10:20;;5;`);
    expect(text).not.toMatch(/Amina|20123456|Fragile/);
    await setPlan(app, shop.businessId, 'FREE');
    await shop.client.get(url).expect(403);
  });
});
