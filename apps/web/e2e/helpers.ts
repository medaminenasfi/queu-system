import { execFileSync } from 'node:child_process';
import { randomInt, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { type Browser, expect, type Page } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };

export const APP = process.env.APP_URL!;
export const ADMIN = process.env.ADMIN_URL!;
export const PASSWORD = 'correct horse battery';
export const newEmail = () => `${randomUUID()}@example.test`;

/** A separate person: own cookies, own address (so tests don't share rate limits). */
export async function visitor(browser: Browser): Promise<Page> {
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip } });
  return context.newPage();
}

export async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, page.url()).toBe(0);
}

/** Reads the newest email sent to this address and returns its link. */
export async function linkFromEmail(email: string): Promise<string> {
  return (await textOfEmail(email)).match(/https?:\/\/\S+/)![0];
}

/** In development, an SMS is an email to <number>@sms.localhost. */
export async function textOfEmail(email: string): Promise<string> {
  const inbox = process.env.MAIL_INBOX_URL!;
  let id = '';
  await expect
    .poll(async () => {
      const response = await fetch(
        `${inbox}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
      );
      const { messages } = (await response.json()) as { messages: { ID: string }[] };
      return (id = messages[0]?.ID ?? '');
    })
    .not.toBe('');
  const message = (await (await fetch(`${inbox}/api/v1/message/${id}`)).json()) as { Text: string };
  return message.Text;
}

export async function signUp(page: Page, email: string, business: string) {
  await page.goto(`${APP}/en/register`);
  await page.getByLabel(en.auth.name).fill('Test');
  await page.getByLabel(en.auth.email).fill(email);
  await page.getByLabel(en.auth.password).fill(PASSWORD);
  await page.getByRole('button', { name: en.auth.register }).click();
  await page.getByLabel(en.business.name).fill(business);
  await page.getByRole('button', { name: en.business.create }).click();
  await expect(page.getByRole('heading', { name: business })).toBeVisible();
}

/** Logs in on the admin host as a new super admin. */
export async function superAdmin(browser: Browser) {
  const page = await visitor(browser);
  const email = newEmail();
  await signUp(page, email, 'Dowr HQ');
  const api = fileURLToPath(new URL('../../api', import.meta.url));
  execFileSync(process.execPath, ['dist/cli/grant-admin.js', email], {
    cwd: api,
    env: { ...process.env, DATABASE_URL: process.env.TEST_DATABASE_URL },
  });
  await page.goto(`${ADMIN}/en`);
  await page.getByLabel(en.auth.email).fill(email);
  await page.getByLabel(en.auth.password).fill(PASSWORD);
  await page.getByRole('button', { name: en.auth.login }).click();
  await expect(page.getByRole('heading', { name: en.admin.title })).toBeVisible();
  return page;
}

export async function activatePro(browser: Browser, ownerEmail: string) {
  const page = await superAdmin(browser);
  await page.getByRole('searchbox').fill(ownerEmail);
  await page.getByRole('button', { name: en.admin.searchAction }).click();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button', { name: en.admin.manage }).click();
  await page.getByLabel(en.admin.validUntil).fill('2099-12-31');
  await page.getByLabel(en.admin.amount).fill('49.500');
  await page.getByRole('button', { name: en.admin.apply }).click();
  await expect(page.getByText(en.admin.applied)).toBeVisible();
  await expect(page.getByText('49.500 TND')).toBeVisible();
  await expectNoOverflow(page);
}

/** Calls the API as the person logged in on this page. */
export async function call<T>(page: Page, method: string, path: string, body?: object) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/v1${path}`, {
        method,
        headers: body && { 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      });
      if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
      return (response.status === 204 ? null : await response.json()) as T;
    },
    { method, path, body },
  );
}

/** An owner with an open queue and a QR code. Set up through the API: fast, and not under test. */
export async function openShop(browser: Browser, name: string, services = [{ fr: 'Coupe' }]) {
  const owner = await visitor(browser);
  const email = newEmail();
  await signUp(owner, email, name);
  const me = await call<{ memberships: { business: { id: string; slug: string } }[] }>(
    owner,
    'GET',
    '/me',
  );
  // The test database keeps earlier runs, so the slug is not always the name
  const { id: businessId, slug } = me.memberships[0]!.business;
  const base = `/businesses/${businessId}`;
  const queue = await call<{ id: string; counterIds: string[] }>(owner, 'POST', `${base}/queues`, {
    name: { fr: 'Coiffure', ar: 'حلاقة', en: 'Haircuts' },
    services: services.map((service) => ({ name: service, avgMinutes: 20 })),
    counterLabel: 'Chair 1',
  });
  await call(owner, 'POST', `/queues/${queue.id}/open`);
  const code = await call<{ url: string }>(owner, 'POST', `${base}/entry-points`, {
    type: 'QR',
    label: 'Door',
    targetId: queue.id,
  });
  const callNext = () =>
    call(owner, 'POST', `/queues/${queue.id}/call-next`, { counterId: queue.counterIds[0] });
  return { owner, email, businessId, slug, queue, scanUrl: code.url, callNext };
}

export async function openSetting(
  page: Page,
  text: typeof en,
  item: 'business' | 'team' | 'profile' | 'subscription' | 'feedback' | 'branches',
) {
  await page.getByRole('navigation').getByRole('link', { name: text.nav.settings }).click();
  await page.getByRole('link', { name: text.settings[item] }).click();
}
