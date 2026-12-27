import { expect, test } from '@playwright/test';
import ar from '../messages/ar.json' with { type: 'json' };
import en from '../messages/en.json' with { type: 'json' };
import fr from '../messages/fr.json' with { type: 'json' };
import { activatePro, call, expectNoOverflow, openShop, visitor } from './helpers';

const TEXTS = { ar, en, fr };

test('scan, join, wait, get called and answer', async ({ browser }) => {
  const shop = await openShop(browser, 'Barber One');
  const [first, second] = [await visitor(browser), await visitor(browser)];
  for (const page of [first, second]) {
    await page.goto(shop.scanUrl);
    await expect(page.getByRole('heading', { name: 'Haircuts' })).toBeVisible();
    await expectNoOverflow(page);
    await page.getByRole('button', { name: en.join.submit }).click();
    await expect(page).toHaveURL(/\/en\/ticket\/[\w-]{43}$/);
  }
  await expect(first.getByRole('heading', { name: 'You are next' })).toBeVisible();
  await expect(second.getByRole('heading', { name: '1 person before you' })).toBeVisible();
  // The tap on "Take a number" unlocked the sound
  await expect(first.getByText(en.ticket.soundOn)).toBeVisible();
  await expectNoOverflow(second);

  const calledAt = Date.now();
  await shop.callNext();
  await expect(first.getByRole('heading', { name: en.ticket.calledTitle })).toBeVisible();
  expect(Date.now() - calledAt).toBeLessThan(2000); // NFR-01
  await expect(first.getByText('Go to: Chair 1')).toBeVisible();
  await expect(second.getByRole('heading', { name: 'You are next' })).toBeVisible();
  await expectNoOverflow(first);
  await first.getByRole('button', { name: en.ticket.coming }).click();
  await expect(first.getByText(en.ticket.comingSent)).toBeVisible();

  await second.getByRole('button', { name: en.ticket.leave }).click();
  await second.getByRole('button', { name: en.ticket.leaveConfirm }).click();
  await expect(second.getByRole('heading', { name: en.ticket.CANCELLED })).toBeVisible();
});

test('a copied join link does not work, and a second scan finds the same ticket', async ({
  browser,
}) => {
  const shop = await openShop(browser, 'Barber Two');
  const [customer, friend] = [await visitor(browser), await visitor(browser)];
  await customer.goto(shop.scanUrl);
  const link = customer.url();
  await friend.goto(link);
  await expect(friend.getByRole('heading', { name: en.join.scanTitle })).toBeVisible();
  await expect(friend.getByRole('button', { name: en.join.submit })).toHaveCount(0);

  await customer.getByRole('button', { name: en.join.submit }).click();
  await expect(customer).toHaveURL(/\/ticket\//);
  const ticket = customer.url();
  await customer.goto(shop.scanUrl);
  await expect(customer).toHaveURL(ticket);
});

test('shows the right state after losing and regaining the network', async ({ browser }) => {
  const shop = await openShop(browser, 'Barber Three');
  const customer = await visitor(browser);
  await customer.goto(shop.scanUrl);
  await customer.getByRole('button', { name: en.join.submit }).click();
  await expect(customer.getByText('You are next')).toBeVisible();
  await customer.context().setOffline(true);
  await shop.callNext();
  await customer.waitForTimeout(500);
  await expect(customer.getByText('You are next')).toBeVisible();
  await customer.context().setOffline(false);
  await expect(customer.getByRole('heading', { name: en.ticket.calledTitle })).toBeVisible({
    timeout: 15_000,
  });
});

for (const locale of ['ar', 'fr'] as const) {
  test(`paid options, closed page and right layout in ${locale}`, async ({ browser }) => {
    const text = TEXTS[locale];
    const shop = await openShop(browser, `Clinique ${locale}`, [{ fr: 'Coupe' }]);
    await activatePro(browser, shop.email);
    const { owner, queue, businessId } = shop;
    await call(owner, 'PATCH', `/businesses/${businessId}`, {
      languages: ['fr', 'ar'],
      openingHours: { mon: [{ open: '09:00', close: '18:00' }] },
    });
    await call(owner, 'POST', `/queues/${queue.id}/services`, {
      name: { fr: 'Barbe', ar: 'لحية' },
      avgMinutes: 10,
    });
    await call(owner, 'PATCH', `/queues/${queue.id}`, {
      question: { fr: 'Quel modèle ?', ar: 'أي موديل؟' },
      waitingMessage: { fr: 'Café offert', ar: 'قهوة مجانية' },
      phoneRequired: true,
    });

    const context = await browser.newContext({ locale: `${locale}-TN` });
    const customer = await context.newPage();
    await customer.goto(shop.scanUrl);
    await expect(customer.locator('html')).toHaveAttribute('dir', locale === 'ar' ? 'rtl' : 'ltr');
    await customer.getByRole('button', { name: text.join.submit }).click();
    await expect(customer.getByText(text.validation.required).first()).toBeVisible();
    await customer.getByRole('radio', { name: locale === 'ar' ? 'لحية' : 'Barbe' }).check();
    await customer.getByLabel(text.join.phoneRequired).fill('20 123 456');
    await expectNoOverflow(customer);
    await customer.getByRole('button', { name: text.join.submit }).click();
    await expect(customer.getByText(locale === 'ar' ? 'قهوة مجانية' : 'Café offert')).toBeVisible();
    await expectNoOverflow(customer);
    await customer.getByRole('button', { name: text.ticket.delay }).click();
    await customer.getByRole('button', { name: text.ticket.delayConfirm }).click();
    await expect(customer.getByText(text.errors.LAST_IN_LINE)).toBeVisible();

    await call(owner, 'POST', `/queues/${queue.id}/close`);
    const late = await context.browser()!.newContext({ locale: `${locale}-TN` });
    const page = await late.newPage();
    await page.goto(shop.scanUrl);
    await expect(page.getByRole('heading', { name: text.join.CLOSED })).toBeVisible();
    await expect(page.getByText('09:00 – 18:00')).toBeVisible();
    await expectNoOverflow(page);
  });
}
