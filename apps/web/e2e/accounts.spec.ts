import { expect, test } from '@playwright/test';
import ar from '../messages/ar.json' with { type: 'json' };
import en from '../messages/en.json' with { type: 'json' };
import fr from '../messages/fr.json' with { type: 'json' };
import {
  activatePro,
  APP,
  expectNoOverflow,
  linkFromEmail,
  newEmail,
  PASSWORD,
  visitor,
  openSetting,
} from './helpers';

for (const [locale, t] of Object.entries({ fr, ar, en })) {
  test(`sign up, create a business, log out and log in (${locale})`, async ({ browser }) => {
    const page = await visitor(browser);
    const email = newEmail();

    await page.goto(`/${locale}`);
    await page.getByRole('link', { name: t.home.register }).click();
    await expect(page).toHaveURL(`${APP}/${locale}/register`);
    await page.getByRole('button', { name: t.auth.register }).click();
    await expect(page.getByText(t.validation.required).first()).toBeVisible();
    await expectNoOverflow(page);

    await page.getByLabel(t.auth.name).fill('Sami');
    await page.getByLabel(t.auth.email).fill(email);
    await page.getByLabel(t.auth.password).fill(PASSWORD);
    await page.getByRole('button', { name: t.auth.register }).click();

    await page.getByLabel(t.business.name).fill('Salon Sami');
    await page.getByRole('button', { name: t.business.create }).click();
    await expect(page.getByRole('heading', { name: 'Salon Sami' })).toBeVisible();
    await expectNoOverflow(page);

    await openSetting(page, t, 'business');
    await page.getByLabel(t.business.address).fill('Tunis');
    await page.getByRole('button', { name: t.common.save, exact: true }).click();
    await expect(page.getByRole('status')).toHaveText(t.common.saved);
    await page.getByRole('checkbox', { name: t.hours.mon }).check();
    await page.getByRole('button', { name: t.hours.addBreak }).click();
    await expectNoOverflow(page);
    await page.getByRole('button', { name: t.business.saveHours }).click();
    await expect(page.getByText(t.common.saved)).toHaveCount(2);
    await page.reload();
    await expect(page.getByLabel(t.business.address)).toHaveValue('Tunis');
    await expect(page.getByRole('button', { name: t.hours.removeBreak })).toBeVisible();

    await openSetting(page, t, 'profile');
    await expectNoOverflow(page);
    await page.getByRole('button', { name: t.profile.logout }).click();
    await expect(page).toHaveURL(`${APP}/${locale}/login`);
    await page.goto(`${APP}/${locale}/team`);
    await expect(page).toHaveURL(`${APP}/${locale}/login`);

    await page.getByLabel(t.auth.email).fill(email);
    await page.getByLabel(t.auth.password).fill('wrong password');
    await page.getByRole('button', { name: t.auth.login }).click();
    await expect(page.getByText(t.errors.BAD_CREDENTIALS)).toBeVisible();
    await page.getByLabel(t.auth.password).fill(PASSWORD);
    await page.getByRole('button', { name: t.auth.login }).click();
    await expect(page.getByRole('heading', { name: 'Salon Sami' })).toBeVisible();
  });
}

test('invited staff join by email and never see owner pages', async ({ browser }) => {
  const [owner, staff] = [await visitor(browser), await visitor(browser)];
  const email = newEmail();
  const ownerEmail = newEmail();
  await owner.goto(`${APP}/en/register`);
  await owner.getByLabel(en.auth.name).fill('Owner');
  await owner.getByLabel(en.auth.email).fill(ownerEmail);
  await owner.getByLabel(en.auth.password).fill(PASSWORD);
  await owner.getByRole('button', { name: en.auth.register }).click();
  await owner.getByLabel(en.business.name).fill('Lab One');
  await owner.getByRole('button', { name: en.business.create }).click();
  await expect(owner.getByRole('heading', { name: 'Lab One' })).toBeVisible();
  await openSetting(owner, en, 'team');
  await expect(owner.getByText(en.team.upgrade)).toBeVisible();
  await activatePro(browser, ownerEmail);
  await owner.reload();
  await owner.getByLabel(en.team.name, { exact: true }).fill('Karim');
  await owner.getByLabel(en.team.email).fill(email);
  await owner.getByRole('button', { name: en.team.sendInvite }).click();
  await expect(owner.getByText(en.team.invited)).toBeVisible();
  await expect(owner.getByRole('listitem').filter({ hasText: email })).toContainText(
    en.team.pending,
  );
  await expectNoOverflow(owner);

  await staff.goto(await linkFromEmail(email));
  await staff.getByLabel(en.auth.newPassword).fill(PASSWORD);
  await staff.getByRole('button', { name: en.auth.savePassword }).click();
  await expect(staff.getByRole('heading', { name: 'Lab One' })).toBeVisible();
  await expect(staff.getByRole('link', { name: en.nav.queues })).toHaveCount(0);
  await staff.getByRole('link', { name: en.nav.settings }).click();
  await expect(staff.getByRole('link', { name: en.settings.profile })).toBeVisible();
  await expect(staff.getByRole('link', { name: en.settings.team })).toHaveCount(0);
  await staff.goto(`${APP}/en/team`);
  await expect(staff.getByText(en.errors.FORBIDDEN)).toBeVisible();

  await owner.getByRole('button', { name: en.team.remove }).click();
  await owner.getByRole('button', { name: en.team.remove }).last().click();
  await expect(owner.getByText('Karim', { exact: true })).toHaveCount(0);
});

test('a forgotten password is reset by email', async ({ browser }) => {
  const page = await visitor(browser);
  const email = newEmail();
  await page.goto(`${APP}/fr/register`);
  await page.getByLabel(fr.auth.name).fill('Lina');
  await page.getByLabel(fr.auth.email).fill(email);
  await page.getByLabel(fr.auth.password).fill(PASSWORD);
  await page.getByRole('button', { name: fr.auth.register }).click();
  await expect(page.getByRole('button', { name: fr.business.create })).toBeVisible();
  await page.context().clearCookies();
  await page.goto(`${APP}/fr/forgot-password`);
  await page.getByLabel(fr.auth.email).fill(email);
  await page.getByRole('button', { name: fr.auth.sendLink }).click();
  await expect(page.getByText(fr.auth.forgotSent)).toBeVisible();
  const link = await linkFromEmail(email);
  await page.goto(link);
  await page.getByLabel(fr.auth.newPassword).fill('a new long password');
  await page.getByRole('button', { name: fr.auth.savePassword }).click();
  await expect(page.getByRole('button', { name: fr.business.create })).toBeVisible();

  await page.goto('about:blank');
  await page.goto(link);
  await page.getByLabel(fr.auth.newPassword).fill('yet another password');
  await page.getByRole('button', { name: fr.auth.savePassword }).click();
  await expect(page.getByText(fr.errors.LINK_EXPIRED)).toBeVisible();
});

test('app pages are not reachable on the public host', async ({ page }) => {
  await page.goto('/en/app/team');
  await expect(page.getByRole('heading', { name: en.notFound.title })).toBeVisible();
});

test('a form cannot be sent before the page is ready, so no password reaches a URL', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ['login', 'register']) {
    await page.goto(`${APP}/en/${path}`);
    await expect(page.locator('main form')).toHaveAttribute('method', 'post');
    await expect(page.locator('main form button[type=submit]')).toBeDisabled();
    await page.getByLabel(en.auth.password).fill(PASSWORD);
    await page.getByLabel(en.auth.password).press('Enter');
    await expect(page).toHaveURL(`${APP}/en/${path}`);
  }
});
