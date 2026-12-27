import { readdirSync, readFileSync } from 'node:fs';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { BranchSummary, DisplayDetails, PublicQueueSummary, QueueSetup } from '@dowr/shared';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  browser,
  createBusiness,
  createTestApp,
  join,
  openQueue,
  register,
  setPlan,
} from './helpers.js';

let app: NestExpressApplication;
let db: PrismaService;
beforeAll(async () => {
  ({ app } = await createTestApp());
  db = app.get(PrismaService);
});
afterAll(() => app.close());

describe('branches', () => {
  it('starts with one, and more need Pro Ultimate', async () => {
    const { client } = await register(app);
    const { id } = await createBusiness(client);
    const url = `/v1/businesses/${id}/branches`;
    expect((await client.get(url).expect(200)).body).toMatchObject([
      { name: 'Salon Test', address: null, queues: 0 },
    ]);
    const refused = await client.post(url).send({ name: 'La Marsa' }).expect(403);
    expect(refused.body.error.code).toBe('PLAN_LIMIT');
    await setPlan(app, id, 'PRO');
    await client.post(url).send({ name: 'La Marsa', address: 'Rue 1' }).expect(201);
  });

  it('groups queues and counters, and deletes only empty branches', async () => {
    const shop = await openQueue(app);
    const url = `/v1/businesses/${shop.businessId}/branches`;
    const marsa = (await shop.client.post(url).send({ name: 'La Marsa' }).expect(201))
      .body as BranchSummary;
    const { body: queue } = await shop.client
      .post(`/v1/businesses/${shop.businessId}/queues`)
      .send({
        name: { fr: 'Marsa' },
        branchId: marsa.id,
        services: [{ name: { fr: 'Coupe' }, avgMinutes: 20 }],
      })
      .expect(201);
    // Its own counter, not the one of the first branch
    expect(queue.branchId).toBe(marsa.id);
    expect(queue.counterIds).not.toContain(shop.counterId);
    const setup = (await shop.client.get(`/v1/businesses/${shop.businessId}/queues`).expect(200))
      .body as QueueSetup;
    expect(setup.branches.map(({ name }) => name)).toEqual(['Salon Test', 'La Marsa']);

    const { body } = await browser(app).get(`/v1/public/queues/${shop.slug}`).expect(200);
    const names = (body.queues as PublicQueueSummary[]).map(({ branch }) => branch?.name);
    expect(names).toEqual(['Salon Test', 'La Marsa']);

    const remove = (id: string) => shop.client.delete(`/v1/branches/${id}`);
    expect((await remove(marsa.id).expect(409)).body.error.code).toBe('BRANCH_IN_USE');
    const move = { branchId: shop.queue.branchId };
    await shop.client.patch(`/v1/queues/${queue.id}`).send(move).expect(200);
    await remove(marsa.id).expect(204);
    await shop.client.delete(`/v1/branches/${shop.queue.branchId}`).expect(409);
  });

  it('uses its own opening hours', async () => {
    const shop = await openQueue(app);
    const branchUrl = `/v1/branches/${shop.queue.branchId}`;
    const hours = { mon: [{ open: '08:00', close: '12:00' }] };
    const see = async () =>
      (await browser(app).get(`/v1/public/queue/${shop.slug}/${shop.queue.id}`)).body.openingHours;
    await shop.client
      .patch(`/v1/businesses/${shop.businessId}`)
      .send({ openingHours: { tue: hours.mon } })
      .expect(200);
    expect(await see()).toEqual({ tue: hours.mon });
    await shop.client.patch(branchUrl).send({ openingHours: hours }).expect(200);
    expect(await see()).toEqual(hours);
  });

  it('belongs to one business, and only the owner changes it', async () => {
    const [shop, other] = [await openQueue(app), await openQueue(app)];
    const mine = `/v1/branches/${shop.queue.branchId}`;
    await other.client.patch(mine).send({ name: 'x' }).expect(404);
    await other.client.delete(mine).expect(404);
    await other.client
      .patch(`/v1/queues/${other.queue.id}`)
      .send({ branchId: shop.queue.branchId })
      .expect(400);
    const manager = await register(app);
    await join(shop.client, shop.businessId, manager.email, 'MANAGER');
    await manager.client.get(`/v1/businesses/${shop.businessId}/branches`).expect(200);
    await manager.client.patch(mine).send({ name: 'x' }).expect(403);
  });

  it('keeps all the data of businesses that existed before', async () => {
    const root = new URL('../prisma/migrations/', import.meta.url);
    const files = readdirSync(root).filter((name) => /^\d/.test(name));
    const index = files.findIndex((name) => name.endsWith('_branches_and_remote'));
    const sql = (name: string) => readFileSync(new URL(`${name}/migration.sql`, root), 'utf8');
    const undo = new Error('undo');
    // A copy of the old database in its own schema, which disappears at the end
    const work = db.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe('CREATE SCHEMA before_branches');
        await tx.$executeRawUnsafe('SET LOCAL search_path TO before_branches');
        for (const name of files.slice(0, index)) await tx.$executeRawUnsafe(sql(name));
        await tx.$executeRawUnsafe(`
          INSERT INTO "Business" (id, name, slug, address)
            VALUES ('b1', 'Salon', 'salon', 'Rue 1'), ('b2', 'Labo', 'labo', NULL);
          INSERT INTO "Queue" (id, "businessId", name, "dailyCounter")
            VALUES ('q1', 'b1', '{"fr":"A"}', 7), ('q2', 'b1', '{"fr":"B"}', 0),
              ('q3', 'b2', '{"fr":"C"}', 3);
          INSERT INTO "Service" (id, "queueId", name) VALUES ('s1', 'q1', '{"fr":"S"}');
          INSERT INTO "Ticket" (id, "queueId", "serviceId", "serviceDate", number, "displayCode",
            source, "sortKey", "publicToken", "customerName")
            VALUES ('t1', 'q1', 's1', '2026-12-01', 7, '7', 'QR', 1, 'token', 'Amina');`);
        const read = () =>
          tx.$queryRawUnsafe<{ data: Record<string, unknown> }[]>(`
            SELECT to_jsonb(q) - 'branchId' AS data FROM "Queue" q
            UNION ALL SELECT to_jsonb(t) FROM "Ticket" t
            UNION ALL SELECT to_jsonb(b) FROM "Business" b ORDER BY 1`);
        const before = await read();
        await tx.$executeRawUnsafe(sql(files[index]!));
        const after = await read();
        const kept = after.filter(({ data }) =>
          before.some((old) =>
            Object.entries(old.data).every(
              ([key, value]) => JSON.stringify(data[key]) === JSON.stringify(value),
            ),
          ),
        );
        expect(before).toHaveLength(6);
        expect(kept).toHaveLength(6);
        const queues = await tx.$queryRawUnsafe(`
          SELECT q.id, b."businessId", b.name FROM "Queue" q
          JOIN "Branch" b ON b.id = q."branchId" ORDER BY q.id`);
        expect(queues).toEqual([
          { id: 'q1', businessId: 'b1', name: 'Salon' },
          { id: 'q2', businessId: 'b1', name: 'Salon' },
          { id: 'q3', businessId: 'b2', name: 'Labo' },
        ]);
        throw undo;
      },
      { timeout: 15_000 },
    );
    await expect(work).rejects.toBe(undo);
  });
});

describe('screens and branding', () => {
  it('shows pictures and reads calls out on the TV', async () => {
    const shop = await openQueue(app, { settings: { voices: ['ar', 'fr'] } });
    const url = `/v1/businesses/${shop.businessId}/slides`;
    const picture = await sharp({
      create: { width: 3000, height: 1000, channels: 3, background: '#a33' },
    })
      .jpeg()
      .toBuffer();
    const upload = () => shop.client.post(url).attach('file', picture, 'promo.jpg');
    const { body: slide } = await upload().expect(201);
    await shop.client.post(url).attach('file', Buffer.from('<svg/>'), 'x.svg').expect(400);

    const { body } = await shop.client.post(`/v1/queues/${shop.queue.id}/display-key`).expect(201);
    const tv = browser(app);
    await tv
      .post('/v1/display/session')
      .send({ key: body.url.split('#')[1] })
      .expect(200);
    const state = async () =>
      ((await tv.get(`/v1/display/${shop.queue.id}`).expect(200)).body as DisplayDetails).display;
    expect(await state()).toMatchObject({ voices: ['ar', 'fr'], slides: [slide.url] });
    const image = await tv.get(slide.url.replace('/api', '')).expect(200);
    expect(await sharp(image.body as Buffer).metadata()).toMatchObject({ width: 1920 });

    const other = await openQueue(app);
    await other.client.delete(`/v1/slides/${slide.id}`).expect(404);
    await shop.client.delete(`/v1/slides/${slide.id}`).expect(204);
    expect((await state()).slides).toEqual([]);
    await tv.get(slide.url.replace('/api', '')).expect(404);
    await setPlan(app, shop.businessId, 'FREE');
    await upload().expect(403);
  });

  it('hides "Powered by Dowr" with Pro Ultimate only', async () => {
    const shop = await openQueue(app, { plan: 'FREE' });
    const update = () =>
      shop.client.patch(`/v1/businesses/${shop.businessId}`).send({ hideBranding: true });
    const see = async () =>
      (await browser(app).get(`/v1/public/queues/${shop.slug}`)).body.business.branding;
    await update().expect(403);
    await setPlan(app, shop.businessId, 'PRO');
    expect(await see()).toBe(true);
    await update().expect(200);
    expect(await see()).toBe(false);
    await setPlan(app, shop.businessId, 'FREE');
    expect(await see()).toBe(true);
  });
});
