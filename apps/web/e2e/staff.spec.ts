import { expect, type Page, test } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };
import {
  activatePro,
  APP,
  call,
  expectNoOverflow,
  newEmail,
  openShop,
  signUp,
  visitor,
} from './helpers';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test('an owner goes from sign-up to the first call without help', async ({ browser }) => {
  const owner = await visitor(browser);
  await signUp(owner, newEmail(), 'First Day');
  await owner.getByRole('link', { name: en.dashboard.stepQueue }).click();
  await owner.getByLabel(en.queues.firstService).fill('Coupe');
  await button(owner, en.queues.create).click();
  await expect(owner.getByText(en.validation.required)).toBeVisible();
  await owner.getByLabel(en.queues.name).fill('Coiffure');
  await owner.getByLabel(en.queues.minutes).fill('20');
  await expectNoOverflow(owner);
  await button(owner, en.queues.create).click();
  await expect(owner.getByRole('heading', { name: 'Coiffure' })).toBeVisible();
  await expect(owner.getByText('Coupe · 20 min')).toBeVisible();
  await expect(owner.getByText(en.queues.upgradeServices)).toBeVisible();
  await expectNoOverflow(owner);

  await owner.getByRole('link', { name: en.queues.goCodes }).click();
  await owner.getByLabel(en.entryPoints.label).fill('Door');
  await button(owner, en.entryPoints.create).click();
  const download = owner.waitForEvent('download');
  await button(owner, en.entryPoints.poster).click();
  expect((await download).suggestedFilename()).toBe('dowr-Door.pdf');
  await owner.getByLabel(en.entryPoints.leadsTo).selectOption({ label: 'Coiffure' });
  await expect(owner.getByLabel(en.entryPoints.leadsTo)).toHaveValue(/.+/);
  await expectNoOverflow(owner);

  await owner.getByRole('link', { name: en.nav.console }).click();
  await expect(button(owner, en.console.add)).toBeDisabled(); // still closed
  await button(owner, en.console.OPEN).click();
  await button(owner, en.console.add).click();
  await owner.getByLabel(en.join.name).fill('Mohamed');
  await button(owner, en.console.giveNumber).click();
  await expect(owner.getByText('Number 1 given')).toBeVisible();
  await button(owner, 'Call 1').click();
  await expect(owner.getByText(en.console.noShowIn)).toBeVisible();
  await expectNoOverflow(owner);
  await button(owner, en.console.arrived).click();
  await button(owner, en.console.finish).click();
  await expect(owner.getByText('1 person served today')).toBeVisible();

  // Nothing left to do on the home page
  await owner.getByRole('link', { name: en.nav.home }).click();
  await expect(owner.getByText(en.dashboard.stepHours)).toBeVisible();
});

test('a day with 20 customers, played from one phone and seen on another', async ({ browser }) => {
  test.setTimeout(90_000);
  const shop = await openShop(browser, 'Busy Barber');
  const { owner, queue } = shop;
  const second = await owner.context().newPage();
  for (const page of [owner, second]) await page.goto(`${APP}/en/console`);
  for (let i = 1; i <= 20; i++) {
    await call(owner, 'POST', `/queues/${queue.id}/tickets`, { customerName: `Customer ${i}` });
  }
  await expect(second.getByText('20 people waiting')).toBeVisible();

  let served = 0;
  for (let i = 1; i <= 20; i++) {
    await button(owner, `Call ${i}`).click();
    if (i % 7 === 0) {
      await button(owner, en.console.noShow).click(); // 7 and 14 don't come
      await expect(button(owner, `Call ${i + 1}`)).toBeEnabled();
      continue;
    }
    await button(owner, en.console.arrived).click();
    await expect(button(owner, en.console.finish)).toBeEnabled();
    served += 1;
  }
  await button(owner, en.console.finish).click();
  await expect(owner.getByText(`${served} people served today`)).toBeVisible();
  await expect(second.getByText(`${served} people served today`)).toBeVisible();

  // 7 comes back
  await expect(owner.getByRole('heading', { name: en.console.noShows })).toBeVisible();
  await owner.getByRole('listitem').filter({ hasText: 'Customer 7' }).getByRole('button').click();
  await expect(second.getByText('Customer 7')).toBeVisible();
  await expect(second.getByText(en.console.noShowIn)).toBeVisible();
  await expectNoOverflow(owner);
});

test('staff see who is coming, what they asked, and keep notes', async ({ browser }) => {
  const shop = await openShop(browser, 'Phone Repair');
  await activatePro(browser, shop.email);
  const { owner, queue } = shop;
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  await owner.getByLabel(en.queues.question).fill('Quel modèle ?');
  await owner.getByLabel(en.queues.maxSize).fill('2');
  await button(owner, en.common.save).click();
  await expect(owner.getByRole('status')).toHaveText(en.common.saved);
  await button(owner, en.queues.addService).click();
  await owner.getByLabel(en.queues.serviceName).fill('Écran');
  await button(owner, en.common.save).first().click();
  await expect(owner.getByText('Écran · 15 min')).toBeVisible();
  await expectNoOverflow(owner);

  await owner.goto(`${APP}/en/queues`);
  await button(owner, en.counters.add).click();
  await owner.getByLabel(en.counters.label, { exact: true }).fill('Karim');
  await owner.getByLabel(en.counters.person).selectOption({ label: 'Test' });
  await button(owner, en.common.save).click();
  await expect(owner.getByText('Karim')).toBeVisible();

  const customer = await visitor(browser);
  await customer.goto(shop.scanUrl);
  await customer.getByRole('radio', { name: 'Écran' }).check();
  await customer.getByLabel(en.join.person).selectOption({ label: 'Karim' });
  await customer.getByLabel('Quel modèle ?').fill('iPhone 13');
  await button(customer, en.join.submit).click();
  await expect(customer.getByText(en.ticket.yourNumber)).toBeVisible();

  await owner.goto(`${APP}/en/console`);
  await expect(owner.getByText('Écran · with Karim')).toBeVisible();
  await owner.getByText(en.console.details).click();
  await expect(owner.getByText('iPhone 13')).toBeVisible();
  await owner.getByLabel(en.console.note).fill('Bring the box');
  await button(owner, en.common.save).click();
  await expect(owner.locator('summary', { hasText: 'Bring the box' })).toBeVisible();
  // The first counter can't take someone who asked for Karim
  await expect(button(owner, en.console.nobody)).toBeDisabled();
  await owner.getByLabel(en.console.counter).selectOption({ label: 'Karim' });
  await button(owner, 'Call 1').click();
  await expect(customer.getByText('Go to: Karim')).toBeVisible();
  await button(customer, en.ticket.coming).click();
  await expect(owner.getByText(en.console.coming)).toBeVisible();
  await expectNoOverflow(owner);
});
