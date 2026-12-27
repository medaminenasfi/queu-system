import { expect, test } from '@playwright/test';
import ar from '../messages/ar.json' with { type: 'json' };
import en from '../messages/en.json' with { type: 'json' };
import { ADMIN, expectNoOverflow, newEmail, PASSWORD, signUp, visitor } from './helpers';

test('a code is created, scanned in the visitor language, and counted', async ({ browser }) => {
  const owner = await visitor(browser);
  await signUp(owner, newEmail(), 'Lab Two');
  await owner.getByRole('link', { name: en.nav.business }).first().click();
  await owner.getByRole('checkbox', { name: 'العربية' }).check();
  await owner.getByRole('button', { name: en.common.save, exact: true }).click();
  await expect(owner.getByRole('status')).toHaveText(en.common.saved);
  await owner
    .locator('input[type=file]')
    .setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await owner.screenshot() });
  await expect(owner.getByRole('button', { name: en.logo.remove })).toBeVisible();

  await owner.getByRole('link', { name: en.nav.entryPoints }).click();
  await owner.getByLabel(en.entryPoints.label).fill('Door');
  await owner.getByRole('button', { name: en.entryPoints.create }).click();
  const url = await owner.locator('bdi').textContent();
  await expectNoOverflow(owner);

  const context = await browser.newContext({ locale: 'ar-TN' });
  const customer = await context.newPage();
  await customer.goto(url!);
  await expect(customer).toHaveURL(new RegExp(`^${process.env.PUBLIC_URL}/ar/q/lab-two`));
  await expect(customer.getByRole('heading', { name: 'Lab Two' })).toBeVisible();
  await expect(customer.getByText(ar.publicBusiness.soonTitle)).toBeVisible();
  const loaded = await customer
    .locator('img')
    .evaluate((img: HTMLImageElement) => img.naturalWidth);
  expect(loaded).toBeGreaterThan(0);
  await expectNoOverflow(customer);
  await owner.reload();
  await expect(owner.getByText('1 scan')).toBeVisible();
});

test('an unknown code shows a clear page', async ({ page }) => {
  await page.goto('/t/ZZZZZZ');
  await expect(page.getByRole('heading', { name: en.notFound.title })).toBeVisible();
});

test('a normal account gets nothing in the admin area', async ({ browser }) => {
  const page = await visitor(browser);
  const email = newEmail();
  await signUp(page, email, 'Shop');
  await page.goto(`${ADMIN}/en`);
  await page.getByLabel(en.auth.email).fill(email);
  await page.getByLabel(en.auth.password).fill(PASSWORD);
  await page.getByRole('button', { name: en.auth.login }).click();
  await expect(page.getByText(en.admin.denied)).toBeVisible();
});
