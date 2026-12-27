import { randomInt, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { BusinessDetails, Me, Role } from '@dowr/shared';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { MailService } from '../src/mail/mail.service.js';
import { createApp } from './create-app.js';

export const PASSWORD = 'correct horse battery';

export interface SentMail {
  kind: string;
  email: string;
  link: string;
}

export async function createTestApp() {
  const mails: SentMail[] = [];
  const mail = {
    send: (kind: string, to: { email: string }, link: string) =>
      mails.push({ kind, email: to.email, link }),
  };
  const app = await createApp((builder) => builder.overrideProvider(MailService).useValue(mail));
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
