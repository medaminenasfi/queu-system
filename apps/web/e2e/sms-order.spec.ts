import { randomInt } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };
import {
  activatePro,
  APP,
  call,
  expectNoOverflow,
  openSetting,
  openShop,
  superAdmin,
  textOfEmail,
  visitor,
} from './helpers';

const codes = (page: Page) => page.locator('li span.text-2xl').allInnerTexts();

test('staff drag people in the line and give priority', async ({ browser }) => {
  const { owner, email, queue } = await openShop(browser, 'Order Shop');
  for (const customerName of ['Amina', 'Bilel', 'Chiraz', 'Dali']) {
    await call(owner, 'POST', `/queues/${queue.id}/tickets`, { customerName, phone: '' });
  }
  const handle = (code: string) => owner.getByRole('button', { name: `Move number ${code}` });
  await owner.goto(`${APP}/en/console`);
  await expect(owner.getByText('Dali')).toBeVisible();
  await expect(handle('1')).toHaveCount(0); // Free
  await activatePro(browser, email);
  await owner.reload();

  await handle('4').scrollIntoViewIfNeeded();
  const [from, to] = [(await handle('4').boundingBox())!, (await handle('2').boundingBox())!];
  await owner.mouse.move(from.x + 20, from.y + 20);
  await owner.mouse.down();
  await owner.mouse.move(to.x + 20, to.y + 10, { steps: 12 });
  await owner.mouse.up();
  await expect.poll(() => codes(owner)).toEqual(['1', '4', '2', '3']);

  // The same with a keyboard
  await handle('1').focus();
  await owner.keyboard.press('Space');
  await owner.waitForTimeout(150);
  await owner.keyboard.press('ArrowDown');
  await owner.waitForTimeout(300);
  await owner.keyboard.press('Space');
  await expect.poll(() => codes(owner)).toEqual(['4', '1', '2', '3']);

  const last = owner.getByRole('listitem').filter({ hasText: 'Chiraz' });
  await last.getByRole('button', { name: en.console.details }).click();
  await last.getByRole('button', { name: en.console.givePriority }).click();
  await expect.poll(() => codes(owner)).toEqual(['3', '4', '1', '2']);
  await expect(owner.getByRole('button', { name: 'Call 3' })).toBeEnabled();
  await expectNoOverflow(owner);
  await owner.reload();
  await expect.poll(() => codes(owner)).toEqual(['3', '4', '1', '2']);
});

test('the owner buys credits, and a customer gets an SMS', async ({ browser }) => {
  const { owner, email, queue, scanUrl, callNext } = await openShop(browser, 'SMS Shop');
  await activatePro(browser, email);
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  await owner.getByLabel(en.queues.smsCalled).check();
  await owner.getByRole('button', { name: en.common.save }).click();
  await expect(owner.getByText(en.common.saved)).toBeVisible();

  const admin = await superAdmin(browser);
  await admin.getByRole('searchbox').fill(email);
  await admin.getByRole('button', { name: en.admin.searchAction }).click();
  await expect(admin.getByRole('listitem')).toHaveCount(1);
  await admin.getByRole('button', { name: en.admin.manage }).click();
  await admin.getByLabel(en.admin.credits).fill('10');
  await admin.getByRole('button', { name: en.admin.addCredits }).click();
  await expect(admin.getByText(en.admin.creditsAdded)).toBeVisible();
  await expectNoOverflow(admin);

  const phone = `20${randomInt(100_000, 999_999)}`;
  const customer = await visitor(browser);
  await customer.goto(scanUrl);
  await expect(customer.getByText(en.join.phoneSms)).toBeVisible();
  await customer.getByLabel(en.join.phone).fill(phone);
  await customer.getByRole('button', { name: en.join.submit }).click();
  await expect(customer.getByText(en.push.sms)).toBeVisible();
  await callNext();
  expect((await textOfEmail(`216${phone}@sms.localhost`)).trim()).toBe(
    "It's your turn! Number 1, Chair 1. SMS Shop",
  );

  await owner.goto(`${APP}/en`);
  await expect(owner.getByText(/few message credits left \(9\)/)).toBeVisible();
  await openSetting(owner, en, 'subscription');
  await expect(owner.getByText('9 credits')).toBeVisible();
  await owner.getByText(en.credits.history, { exact: true }).click();
  await expect(owner.getByText(en.credits.PACK)).toBeVisible();
  await expect(owner.getByText('-1 → 9')).toBeVisible();
  await expectNoOverflow(owner);
});
