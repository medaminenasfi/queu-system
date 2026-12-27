import { createHash, randomInt, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Me } from '@dowr/shared';
import { exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NotificationsService } from '../src/notifications/notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  browser,
  type Browser,
  createBusiness,
  createTestApp,
  newEmail,
  PASSWORD,
  register,
} from './helpers.js';

const CLIENT = 'client-id';
let google: Server;
let app: NestExpressApplication;
let db: PrismaService;
let tools: Awaited<ReturnType<typeof createTestApp>>;
/** What Google will say next, and the form it received. */
let claims: JWTPayload = {};
type Key = Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
let signWith: Key;
let goodKey: Key;
let form = new URLSearchParams();
const texts: { to: string; body: string }[] = [];

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  signWith = goodKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'one', alg: 'RS256' };
  google = createServer((request, response) => {
    void (async () => {
      const send = (body: object) =>
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
      if (request.url === '/keys') return send({ keys: [jwk] });
      let text = '';
      for await (const chunk of request) text += String(chunk);
      form = new URLSearchParams(text);
      const token = new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'one' });
      return send({ id_token: await token.sign(signWith) });
    })();
  });
  await new Promise<void>((resolve) => google.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${(google.address() as AddressInfo).port}`;
  tools = await createTestApp(
    { GOOGLE_CLIENT_ID: CLIENT, GOOGLE_CLIENT_SECRET: 'client-secret' },
    { authorize: 'https://google.test/auth', token: `${base}/token`, keys: `${base}/keys` },
  );
  app = tools.app;
  db = app.get(PrismaService);
  app.get(NotificationsService).register({
    name: 'SMS',
    send: async ({ to, body }) => void texts.push({ to, body }),
  });
});
afterAll(async () => {
  await app.close();
  google.close();
});

/** Goes to Google and back. `change` spoils one thing. */
async function viaGoogle(
  client: Browser,
  person: { sub: string; email: string; name?: string },
  change: { claims?: JWTPayload; state?: string } = {},
) {
  const { headers } = await client.get('/v1/auth/google?locale=en').expect(303);
  const url = new URL(headers.location!);
  const params = url.searchParams;
  claims = {
    iss: 'https://accounts.google.com',
    aud: CLIENT,
    exp: Math.floor(Date.now() / 1000) + 600,
    nonce: params.get('nonce'),
    email_verified: true,
    ...person,
    ...change.claims,
  };
  const back = await client
    .get('/v1/auth/google/callback')
    .query({ code: 'the-code', state: change.state ?? params.get('state') })
    .expect(303);
  return { params, location: back.headers.location! };
}
const person = () => ({ sub: randomUUID(), email: newEmail(), name: 'Amina' });
const me = async (client: Browser) => (await client.get('/v1/me').expect(200)).body as Me;

describe('Google login', () => {
  it('creates an account, then finds it again even after the email changed', async () => {
    const amina = person();
    const client = browser(app);
    const { params, location } = await viaGoogle(client, amina);
    expect(location).toMatch(/\/en\/?$/);
    expect(params.get('redirect_uri')).toMatch(/\/api\/v1\/auth\/google\/callback$/);
    // PKCE: the secret half stays with us until the end
    const challenge = createHash('sha256').update(form.get('code_verifier')!).digest('base64url');
    expect(params.get('code_challenge')).toBe(challenge);
    expect(form.get('client_secret')).toBe('client-secret');
    const first = await me(client);
    expect(first).toMatchObject({ name: 'Amina', email: amina.email, hasPassword: false });

    const again = browser(app);
    await viaGoogle(again, { ...amina, email: newEmail() });
    expect(await me(again)).toMatchObject({ id: first.id, email: amina.email });
  });

  it('links to the account with the same email, and keeps a confirmed one as it is', async () => {
    const { client, email } = await register(app);
    const business = await createBusiness(client);
    await client.post('/v1/auth/forgot-password').send({ email }).expect(204);
    await expect.poll(() => tools.mailTo(email).length).toBe(1);
    const token = tools.tokenIn(tools.mailTo(email)[0]);
    await client.post('/v1/auth/reset-password').send({ token, password: PASSWORD }).expect(200);

    const other = browser(app);
    await viaGoogle(other, { sub: randomUUID(), email: email.toUpperCase() });
    expect((await me(other)).memberships[0]!.business.id).toBe(business.id);
    await browser(app).post('/v1/auth/login').send({ email, password: PASSWORD }).expect(200);
    await me(client);
  });

  it("locks out someone who had opened an account with another person's email", async () => {
    const attacker = await register(app);
    await db.user.update({
      where: { email: attacker.email },
      data: { phone: `+2162${randomInt(1_000_000, 9_999_999)}` },
    });
    const victim = browser(app);
    await viaGoogle(victim, { sub: randomUUID(), email: attacker.email });
    expect(await me(victim)).toMatchObject({ phone: null, hasPassword: false });
    await attacker.client.get('/v1/me').expect(401);
    await browser(app)
      .post('/v1/auth/login')
      .send({ email: attacker.email, password: PASSWORD })
      .expect(401);
  });

  it.each([
    ['an unverified email', { claims: { email_verified: false } }],
    ['a token for another app', { claims: { aud: 'other' } }],
    ['another issuer', { claims: { iss: 'https://evil.test' } }],
    ['an old token', { claims: { exp: 1 } }],
    ['a replayed token', { claims: { nonce: 'old' } }],
    ['a login started elsewhere', { state: 'other' }],
  ])('refuses %s', async (_, change) => {
    const [client, someone] = [browser(app), person()];
    const { location } = await viaGoogle(client, someone, change);
    expect(location).toMatch(/\/en\/login\?error=google$/);
    await client.get('/v1/me').expect(401);
    expect(await db.user.count({ where: { email: someone.email } })).toBe(0);
  });

  it('refuses a token signed by someone else, and a return without a start', async () => {
    signWith = (await generateKeyPair('RS256')).privateKey;
    const { location } = await viaGoogle(browser(app), person());
    signWith = goodKey;
    expect(location).toContain('error=google');
    const alone = await browser(app).get('/v1/auth/google/callback?code=a&state=b').expect(303);
    expect(alone.headers.location).toContain('error=google');
  });
});

const newPhone = () => `+2162${randomInt(1_000_000, 9_999_999)}`;
async function codeFor(phone: string, count = 1) {
  await expect.poll(() => texts.filter(({ to }) => to === phone).length).toBe(count);
  return texts
    .filter(({ to }) => to === phone)
    .at(-1)!
    .body.match(/\d{6}/)![0];
}
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');
async function withPhone(phone = newPhone()) {
  const account = await register(app);
  await account.client.post('/v1/me/phone/code').send({ phone }).expect(204);
  const code = await codeFor(phone);
  await account.client.post('/v1/me/phone').send({ phone, code }).expect(200);
  return { ...account, phone };
}

describe('phone login', () => {
  it('logs in to the account that confirmed the number, once per code', async () => {
    const { phone, me: owner } = await withPhone();
    const client = browser(app);
    const typed = phone.replace('+216', '').replace(/(..)(...)(...)/, '$1 $2 $3');
    await client.post('/v1/auth/phone/code').send({ phone: typed }).expect(204);
    const code = await codeFor(phone, 2);
    const login = (value: string, by = client) =>
      by.post('/v1/auth/phone/login').send({ phone: typed, code: value });
    expect((await login(wrong(code)).expect(400)).body.error.code).toBe('BAD_CODE');
    await login(code).expect(200);
    expect(await me(client)).toMatchObject({ id: owner.id, phone });
    await login(code, browser(app)).expect(400);
  });

  it('answers the same for an unknown number, and sends nothing', async () => {
    const phone = newPhone();
    await browser(app).post('/v1/auth/phone/code').send({ phone }).expect(204);
    await browser(app).post('/v1/auth/phone/login').send({ phone, code: '123456' }).expect(400);
    expect(texts.some(({ to }) => to === phone)).toBe(false);
  });

  it('stops guessing, even from many addresses', async () => {
    const { phone } = await withPhone();
    await browser(app).post('/v1/auth/phone/code').send({ phone }).expect(204);
    const code = await codeFor(phone, 2);
    const guess = (value: string, status: number) =>
      browser(app).post('/v1/auth/phone/login').send({ phone, code: value }).expect(status);
    for (let count = 0; count < 10; count++) await guess(wrong(code), 400);
    await guess(code, 429);
  });

  it('keeps one number for one account, and a code for one purpose', async () => {
    const { phone, client } = await withPhone();
    const other = await register(app);
    await other.client.post('/v1/me/phone/code').send({ phone }).expect(204);
    const code = await codeFor(phone, 2);
    // Asked by someone logged in elsewhere: it doesn't open the owner's account
    await browser(app).post('/v1/auth/phone/login').send({ phone, code }).expect(400);
    const { body } = await other.client.post('/v1/me/phone').send({ phone, code }).expect(409);
    expect(body.error.code).toBe('PHONE_TAKEN');
    await client.delete('/v1/me/phone').expect(204);
    expect((await me(client)).phone).toBeNull();
  });

  it('limits how many messages one account can cause', async () => {
    const { client } = await register(app);
    const ask = (status: number) =>
      client.post('/v1/me/phone/code').send({ phone: newPhone() }).expect(status);
    for (let count = 0; count < 5; count++) await ask(204);
    await ask(429);
    await client.post('/v1/me/phone/code').send({ phone: 'abc' }).expect(400);
  });
});
