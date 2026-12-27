import { randomInt, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import {
  type ApiEnv,
  apiEnvSchema,
  type BusinessDetails,
  JOIN_COOKIE,
  type Me,
  parseEnv,
  type QueueSettings,
  type Role,
} from '@dowr/shared';
import request from 'supertest';
import { GOOGLE_ENDPOINTS, type googleEndpoints } from '../src/auth/google.service.js';
import { ENV } from '../src/config/config.tokens.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';
import { createApp } from './create-app.js';

export const PASSWORD = 'correct horse battery';

export interface SentMail {
  kind: string;
  email: string;
  link: string;
}

/** `env` replaces some settings, for the services that are off by default. */
export async function createTestApp(env: Partial<ApiEnv> = {}, google?: typeof googleEndpoints) {
  const mails: SentMail[] = [];
  const mail = {
    send: (kind: string, to: { email: string }, link: string) =>
      mails.push({ kind, email: to.email, link }),
  };
  const settings = { ...parseEnv(apiEnvSchema, process.env), ...env };
  const app = await createApp((builder) => {
    builder.overrideProvider(MailService).useValue(mail);
    builder.overrideProvider(ENV).useValue(settings);
    if (google) builder.overrideProvider(GOOGLE_ENDPOINTS).useValue(google);
  });
  const mailTo = (email: string) => mails.filter((item) => item.email === email);
  return { app, mailTo, tokenIn: (mail?: SentMail) => mail?.link.split('#')[1] ?? '' };
}

export const newEmail = () => `${randomUUID()}@example.test`;

/** A browser: keeps cookies, and has its own IP so tests don't share rate limits. */
export function browser(app: NestExpressApplication) {
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  return request.agent(app.getHttpServer()).set('x-forwarded-for', ip);
}
export type Browser = ReturnType<typeof browser>;

export async function register(app: NestExpressApplication, email = newEmail()) {
  const client = browser(app);
  const { body } = await client
    .post('/v1/auth/register')
    .send({ name: 'Test', email, password: PASSWORD, locale: 'fr' })
    .expect(201);
  return { client, email, me: body as Me };
}

export async function createBusiness(client: Browser, name = 'Salon Test') {
  const { body } = await client.post('/v1/businesses').send({ name, language: 'fr' }).expect(201);
  return body as BusinessDetails;
}

/** Adds an existing user to the business, then returns their member id. */
export async function join(owner: Browser, businessId: string, email: string, role: Role) {
  const url = `/v1/businesses/${businessId}/members`;
  await owner.post(url).send({ name: 'Member', email, role }).expect(204);
  const { body } = await owner.get(url).expect(200);
  return (body as { id: string; email: string }[]).find((item) => item.email === email)!.id;
}

export async function setPlan(
  app: NestExpressApplication,
  businessId: string,
  plan: 'FREE' | 'PRO',
  planUntil: Date | null = null,
) {
  await app
    .get(PrismaService)
    .business.update({ where: { id: businessId }, data: { plan, planUntil } });
}

export interface TestQueue {
  client: Browser;
  businessId: string;
  slug: string;
  queue: QueueSettings;
  /** The first counter and service, created with the queue. */
  counterId: string;
  serviceId: string;
}

/** An owner with an open queue. Pro Ultimate unless told otherwise. */
export async function openQueue(
  app: NestExpressApplication,
  { plan = 'PRO', settings = {} }: { plan?: 'FREE' | 'PRO'; settings?: object } = {},
): Promise<TestQueue> {
  const { client } = await register(app);
  const { id: businessId, slug } = await createBusiness(client);
  await setPlan(app, businessId, plan);
  const { body: queue } = await client
    .post(`/v1/businesses/${businessId}/queues`)
    .send({ name: { fr: 'Coiffure' }, services: [{ name: { fr: 'Coupe' }, avgMinutes: 20 }] })
    .expect(201);
  if (Object.keys(settings).length > 0) {
    await client.patch(`/v1/queues/${queue.id}`).send(settings).expect(200);
  }
  await client.post(`/v1/queues/${queue.id}/open`).expect(204);
  const [counterId, serviceId] = [queue.counterIds[0], queue.services[0].id];
  return { client, businessId, slug, queue, counterId, serviceId };
}

export async function addCounter(shop: TestQueue, data: object = {}) {
  const { body } = await shop.client
    .post(`/v1/businesses/${shop.businessId}/counters`)
    .send({ label: 'Second', queueIds: [shop.queue.id], ...data })
    .expect(201);
  return body.id as string;
}

/** A customer who has just scanned a code of the shop, like the web app's /t/ route does it. */
export async function scan(
  app: NestExpressApplication,
  shop: TestQueue,
  type: 'QR' | 'NFC' = 'QR',
) {
  const { body } = await shop.client
    .post(`/v1/businesses/${shop.businessId}/entry-points`)
    .send({ type, label: 'Door', targetId: shop.queue.id })
    .expect(201);
  const customer = browser(app);
  const code = body.url.split('/').at(-1);
  const scanned = await customer.post(`/v1/public/entry-points/${code}/scan`).expect(200);
  customer.jar.setCookie(`${JOIN_COOKIE}=${scanned.body.joinToken}`);
  return customer;
}
