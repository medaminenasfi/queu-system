import type { NestExpressApplication } from '@nestjs/platform-express';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TargetRegistry } from '../src/entry-points/target-registry.js';
import { browser, createBusiness, createTestApp, join, register, setPlan } from './helpers.js';

let app: NestExpressApplication;
beforeAll(async () => {
  ({ app } = await createTestApp());
  // Stands in for the queue module, which doesn't exist yet
  app
    .get(TargetRegistry)
    .register('QUEUE', async (businessId, id) => id === `queue-of-${businessId}`);
});
afterAll(() => app.close());

describe('entry points', () => {
  it('re-points a printed code without changing it, and counts scans', async () => {
    const { client } = await register(app);
    const { id, slug } = await createBusiness(client);
    const url = `/v1/businesses/${id}/entry-points`;
    const { body: created } = await client
      .post(url)
      .send({ type: 'QR', label: 'Door' })
      .expect(201);
    expect(created.url).toMatch(/\/t\/[A-HJ-NP-Z2-9]{6}$/);
    const code = created.url.split('/').at(-1);
    const scan = (value: string) => browser(app).post(`/v1/public/entry-points/${value}/scan`);

    expect((await scan(code).expect(200)).body).toMatchObject({ slug, targetId: null });
    const targetId = `queue-of-${id}`;
    const { body: moved } = await client
      .patch(`${url}/${created.id}`)
      .send({ targetId })
      .expect(200);
    expect(moved.url).toBe(created.url);
    expect((await scan(code.toLowerCase()).expect(200)).body).toMatchObject({ slug, targetId });
    expect((await client.get(url)).body).toMatchObject([{ scans: 2, label: 'Door' }]);
    await scan('ZZZZZZ9').expect(404);
  });

  it("can't use or edit another business's targets and codes", async () => {
    const [a, b] = [await register(app), await register(app)];
    const [businessA, businessB] = [await createBusiness(a.client), await createBusiness(b.client)];
    const urlA = `/v1/businesses/${businessA.id}/entry-points`;
    const urlB = `/v1/businesses/${businessB.id}/entry-points`;
    const { body } = await b.client.post(urlB).send({ type: 'NFC', label: 'B' }).expect(201);
    await a.client.get(urlB).expect(404);
    await a.client.patch(`${urlB}/${body.id}`).send({ label: 'X' }).expect(404);
    await a.client.patch(`${urlA}/${body.id}`).send({ label: 'X' }).expect(404);
    const stolen = { type: 'QR', label: 'A', targetId: `queue-of-${businessB.id}` };
    const refused = await a.client.post(urlA).send(stolen).expect(400);
    expect(refused.body.error.code).toBe('BAD_TARGET');
  });

  it('is for owners and managers only', async () => {
    const [owner, manager, staff] = [await register(app), await register(app), await register(app)];
    const { id } = await createBusiness(owner.client);
    await setPlan(app, id, 'PRO');
    await join(owner.client, id, manager.email, 'MANAGER');
    await join(owner.client, id, staff.email, 'STAFF');
    await manager.client.get(`/v1/businesses/${id}/entry-points`).expect(200);
    await staff.client.get(`/v1/businesses/${id}/entry-points`).expect(403);
  });

  it('shows only public details of a business', async () => {
    const { client } = await register(app);
    const { slug } = await createBusiness(client, 'Labo');
    const { body } = await browser(app).get(`/v1/public/queues/${slug}`).expect(200);
    const business = {
      name: 'Labo',
      slug,
      logoUrl: null,
      languages: ['fr'],
      color: null,
      branding: true,
    };
    expect(body).toEqual({ business, queues: [] });
  });
});

describe('logo', () => {
  const image = () =>
    sharp({ create: { width: 1200, height: 600, channels: 3, background: '#0b6b57' } })
      .withExif({ IFD0: { Copyright: 'hidden-data' } })
      .jpeg()
      .toBuffer();

  it('re-encodes, resizes, serves, replaces and removes', async () => {
    const { client } = await register(app);
    const { id } = await createBusiness(client);
    const url = `/v1/businesses/${id}/logo`;
    const first = await client
      .post(url)
      .attach('file', await image(), 'logo.jpg')
      .expect(201);
    const path = (logoUrl: string) => logoUrl.replace('/api', '');
    const served = await browser(app).get(path(first.body.logoUrl)).buffer(true).expect(200);
    expect(served.headers['cache-control']).toContain('immutable');
    const data = await sharp(served.body as Buffer).metadata();
    expect(data).toMatchObject({ format: 'webp', width: 512, height: 256 });
    expect(data.exif).toBeUndefined();

    const second = await client
      .post(url)
      .attach('file', await image(), 'logo.jpg')
      .expect(201);
    await browser(app).get(path(first.body.logoUrl)).expect(404);
    await client.delete(url).expect(204);
    await browser(app).get(path(second.body.logoUrl)).expect(404);
  });

  it('refuses files that are not images, SVG, and files that are too large', async () => {
    const { client } = await register(app);
    const { id } = await createBusiness(client);
    const url = `/v1/businesses/${id}/logo`;
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
    for (const file of [Buffer.from('<script>'), svg]) {
      const { body } = await client.post(url).attach('file', file, 'logo.png').expect(400);
      expect(body.error.code).toBe('BAD_IMAGE');
    }
    await client
      .post(url)
      .attach('file', Buffer.alloc(5 * 1024 * 1024), 'big.png')
      .expect(413);
    await client.post(url).expect(400);
    const other = await register(app);
    await other.client
      .post(url)
      .attach('file', await image(), 'logo.jpg')
      .expect(404);
  });
});
