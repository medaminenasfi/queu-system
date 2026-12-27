import { randomInt } from 'node:crypto';
import { expect, test } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };
import { APP, expectNoOverflow, openSetting, openShop, textOfEmail, visitor } from './helpers';

test('an owner pays online, and the plan starts by itself', async ({ browser }) => {
  const { owner } = await openShop(browser, 'Paying Shop');
  await openSetting(owner, en, 'subscription');
  await expect(owner.getByRole('button', { name: 'Pay 1 year: 500 TND' })).toBeVisible();
  await expectNoOverflow(owner);
  await owner.getByRole('button', { name: 'Pay 1 month: 50 TND' }).click();
  await expect(owner.getByRole('heading', { name: 'Test payment' })).toBeVisible();
  const paymentPage = owner.url();

  // Comes back without paying, then pays in another tab
  await owner.goto(`${APP}/en/subscription`);
  await expect(owner.getByRole('heading', { name: en.billing.pending })).toBeVisible();
  await expectNoOverflow(owner);
  const tab = await owner.context().newPage();
  await tab.goto(paymentPage);
  await tab.getByRole('button', { name: 'Pay' }).click();
  await expect(tab).toHaveURL(`${APP}/en/subscription`);
  await expect(tab.getByRole('heading', { name: en.billing.history })).toBeVisible();
  await expect(tab.getByText('50 TND', { exact: true })).toBeVisible();
  await expectNoOverflow(tab);
  await owner.bringToFront();
  await expect(owner.getByRole('heading', { name: en.billing.pending })).toBeHidden({
    timeout: 15_000,
  });
  await expect(owner.getByRole('heading', { name: en.subscription.renew })).toBeVisible();
});

test('a phone added in the profile opens the account with an SMS code', async ({ browser }) => {
  const phone = `2${randomInt(1_000_000, 9_999_999)}`;
  const inbox = `216${phone}@sms.localhost`;
  const { owner } = await openShop(browser, 'Phone Shop');
  await openSetting(owner, en, 'profile');
  await owner.getByLabel(en.phone.number).fill(phone);
  await owner.getByRole('button', { name: en.phone.send }).click();
  await expect(owner.getByText(en.phone.sent)).toBeVisible();
  const first = (await textOfEmail(inbox)).match(/\d{6}/)![0];
  await owner.getByLabel(en.phone.code).fill(first);
  await expectNoOverflow(owner);
  await owner.getByRole('button', { name: en.phone.confirm }).click();
  await expect(owner.getByRole('button', { name: en.phone.remove })).toBeVisible();
  await expectNoOverflow(owner);

  const other = await visitor(browser);
  await other.goto(`${APP}/en/login`);
  await other.getByRole('link', { name: en.auth.phoneLink }).click();
  await other.getByLabel(en.phone.number).fill(phone);
  await other.getByRole('button', { name: en.phone.send }).click();
  await expect(other.getByText(en.phone.maybeSent)).toBeVisible();
  let code = first;
  await expect
    .poll(async () => (code = (await textOfEmail(inbox)).match(/\d{6}/)![0]))
    .not.toBe(first);
  await other.getByLabel(en.phone.code).fill('12');
  await other.getByRole('button', { name: en.auth.login }).click();
  await expect(other.getByText(en.validation.code)).toBeVisible();
  await expectNoOverflow(other);
  await other.getByLabel(en.phone.code).fill(code);
  await other.getByRole('button', { name: en.auth.login }).click();
  await expect(other.getByRole('heading', { name: 'Phone Shop' })).toBeVisible();
});

test('Google: leaves for the right address, and a failed return is explained', async ({
  browser,
}) => {
  const page = await visitor(browser);
  await page.goto(`${APP}/en/login`);
  await expectNoOverflow(page);
  // Not followed: tests never leave this computer
  const path = '/v1/auth/google?locale=en';
  const link = page.getByRole('link', { name: en.auth.google });
  await expect(link).toHaveAttribute('href', `/api${path}`);
  const answer = await page.request.get(process.env.API_URL + path, { maxRedirects: 0 });
  expect(answer.status()).toBe(303);
  const { host, searchParams } = new URL(answer.headers().location!);
  expect(host).toBe('accounts.google.com');
  expect(searchParams.get('redirect_uri')).toBe(`${APP}/api/v1/auth/google/callback`);
  expect(searchParams.get('client_id')).toBe('test-client');

  // In the browser, for the cookie that remembers the attempt and its language
  await page.evaluate((url) => fetch(url, { redirect: 'manual' }), `/api${path}`);
  await page.goto(`${APP}/api/v1/auth/google/callback?error=access_denied`);
  await expect(page).toHaveURL(`${APP}/en/login?error=google`);
  await expect(page.getByText(en.auth.googleFailed)).toBeVisible();
});
