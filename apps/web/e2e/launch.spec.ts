import type { LiveQueue } from '@dowr/shared';
import { expect, test } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };
import {
  activatePro,
  APP,
  call,
  expectNoOverflow,
  openSetting,
  openShop,
  visitor,
} from './helpers';

const PUBLIC = process.env.PUBLIC_URL!;

test('a TV shows the numbers live, without names, until its link is replaced', async ({
  browser,
}) => {
  const { owner, email, queue, callNext } = await openShop(browser, 'TV Shop');
  await activatePro(browser, email);
  for (const customerName of ['Amina', 'Bilel', 'Chiraz']) {
    await call(owner, 'POST', `/queues/${queue.id}/tickets`, { customerName, phone: '' });
  }
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  await owner.getByRole('button', { name: en.tv.create }).click();
  const link = owner.getByRole('link', { name: en.tv.here });
  const url = (await link.getAttribute('href'))!;
  await expectNoOverflow(owner);

  const tv = await visitor(browser);
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.goto(url);
  await expect(tv.getByRole('listitem')).toHaveText(/Chair 1.*–/);
  expect(tv.url()).toMatch(/\/display\/\w+$/); // the key is gone from the address bar
  await expect(tv.locator('footer')).toContainText('123');
  await callNext();
  await expect(tv.getByRole('listitem')).toHaveText('Chair 11');
  await expect(tv.getByRole('listitem')).toHaveClass(/bg-accent/);
  await expect(tv.locator('main')).not.toContainText('Amina');
  await tv.reload();
  await expect(tv.getByRole('listitem')).toHaveText('Chair 11');

  await owner.reload();
  await owner.getByRole('button', { name: en.tv.replace }).click();
  await expect(link).not.toHaveAttribute('href', url);
  await expect(tv.getByText(/Ouvrez à nouveau le lien|Open the link/)).toBeVisible({
    timeout: 15_000,
  });
});

test('after the visit: review and private feedback, then statistics for the owner', async ({
  browser,
}) => {
  const { owner, email, queue, scanUrl, callNext } = await openShop(browser, 'Feedback Shop');
  await activatePro(browser, email);
  await owner.goto(`${APP}/en`);
  await openSetting(owner, en, 'business');
  const look = owner.locator('section', { hasText: en.look.title });
  await look.getByLabel(en.look.color).fill('#7a1f5c');
  await look.getByLabel(en.look.review).fill('https://example.com');
  await look.getByRole('button', { name: en.common.save }).click();
  await expect(look.getByText(en.validation.googleUrl)).toBeVisible();
  await look.getByLabel(en.look.review).fill('https://g.page/r/test/review');
  await look.getByRole('button', { name: en.common.save }).click();
  await expect(look.getByText(en.common.saved)).toBeVisible();

  const customer = await visitor(browser);
  await customer.goto(scanUrl);
  const join = customer.getByRole('button', { name: en.join.submit });
  await expect(join).toHaveCSS('background-color', 'rgb(122, 31, 92)');
  await join.click();
  await expect(customer).toHaveURL(/\/ticket\//);
  await callNext();
  const live = await call<LiveQueue>(owner, 'GET', `/queues/${queue.id}/live`);
  await call(owner, 'POST', `/tickets/${live.counters[0]!.current!.id}/served`);

  // Both are offered before any opinion is given
  await expect(customer.getByRole('link', { name: en.thanks.google })).toBeVisible();
  await customer.getByRole('button', { name: en.thanks.private }).click();
  await customer.getByRole('button', { name: en.thanks.send }).click();
  await expect(customer.getByText(en.thanks.choose)).toBeVisible();
  await customer.getByText('2 stars').click({ force: true });
  await customer.getByLabel(en.thanks.comment).fill('Too long a wait');
  await expectNoOverflow(customer);
  await customer.getByRole('button', { name: en.thanks.send }).click();
  await expect(customer.getByText(en.thanks.sent)).toBeVisible();
  await expect(customer.getByRole('link', { name: en.thanks.google })).toBeVisible();

  await owner.goto(`${APP}/en`);
  await owner.getByRole('button', { name: en.stats['7d'] }).click();
  await expect(owner.getByRole('definition').first()).toHaveText('1');
  const hours = owner.getByRole('table').first();
  await expect(hours.getByRole('cell', { name: '1', exact: true })).toHaveCount(1);
  await expectNoOverflow(owner);
  await owner.getByRole('link', { name: en.stats.feedback }).click();
  await expect(owner.getByText('Too long a wait')).toBeVisible();
  await expect(owner.getByText('2 out of 5')).toBeAttached();
});

test('a Free owner sees the limits and how to upgrade', async ({ browser }) => {
  const { owner } = await openShop(browser, 'Free Shop');
  await owner.goto(`${APP}/en`);
  await expect(owner.getByText(en.stats.upgrade)).toBeVisible();
  await owner.getByRole('link', { name: en.subscription.see }).click();
  await expect(owner.getByText('0 of 30')).toBeVisible();
  await expect(owner.getByText('50 TND per month')).toBeVisible();
  await expect(owner.getByText('500 TND per year')).toBeVisible();
  const whatsapp = owner.getByRole('link', { name: en.subscription.whatsapp });
  await expect(whatsapp).toHaveAttribute('href', /wa\.me\/21620000000\?text=.*Free%20Shop/);
  await expectNoOverflow(owner);
});

test('pricing and legal pages exist in three languages and fit a phone', async ({ page }) => {
  for (const locale of ['fr', 'ar', 'en']) {
    for (const path of ['pricing', 'privacy', 'terms']) {
      await page.goto(`${PUBLIC}/${locale}/${path}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoOverflow(page);
    }
  }
  // The app links to them from the sign-up form
  await page.goto(`${APP}/en/privacy`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(en.titles.privacy);
  await expect(page.getByText('hello@dowr.test')).toBeVisible();
});
