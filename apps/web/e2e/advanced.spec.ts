import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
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

const TUNIS = { latitude: 36.8065, longitude: 10.1815, accuracy: 10 };
const LA_MARSA = { latitude: 36.8782, longitude: 10.3247, accuracy: 10 };
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

async function proShop(...args: Parameters<typeof openShop>) {
  const shop = await openShop(...args);
  await activatePro(args[0], shop.email);
  return shop;
}
const save = async (page: Page) => {
  await page.getByRole('button', { name: en.common.save, exact: true }).click();
  await expect(page.getByText(en.common.saved)).toBeVisible();
};
const join = async (page: Page) => {
  await page.getByRole('button', { name: en.join.submit }).click();
  await expect(page.getByText(en.ticket.yourNumber)).toBeVisible();
};

test('a customer joins online, then scans the code at the door', async ({ browser }) => {
  const { owner, queue, slug, scanUrl, callNext } = await proShop(browser, 'Online Shop');
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  await owner.getByLabel(en.queues.allowRemote).check();
  await owner.getByLabel(en.queues.checkInMin).fill('7');
  await save(owner);
  const link = await owner.getByText(`/q/${slug}/`).innerText();
  await expectNoOverflow(owner);

  const customer = await visitor(browser);
  await customer.goto(link);
  await expect(customer.getByText(en.join.remoteTitle)).toBeVisible();
  await expect(customer.getByText(/You have 7 minutes after the call/)).toBeVisible();
  await expectNoOverflow(customer);
  await join(customer);
  await expect(customer.getByText(en.ticket.leaveNow)).toBeVisible();
  await owner.goto(`${APP}/en/console`);
  await expect(owner.getByText(en.console.notHere)).toBeVisible();

  await callNext();
  await expect(customer.getByText(/within 7 minutes/)).toBeVisible();
  await expect(owner.getByText(/6:5\d|7:00/)).toBeVisible();
  // The camera opens the code in a new tab: both tabs know
  const second = await customer.context().newPage();
  await second.goto(scanUrl);
  await expect(second.getByText(en.ticket.calledTitle)).toBeVisible();
  await expect(second.getByText(/within 7 minutes/)).toHaveCount(0);
  await expect(customer.getByText(/within 7 minutes/)).toHaveCount(0);
  await expect(owner.getByText(en.console.notHere)).toHaveCount(0);
  await expect(owner.getByText(/2:5\d|3:00/)).toBeVisible();
});

test('only people near the shop can join when it checks the location', async ({ browser }) => {
  const { owner, queue, scanUrl } = await proShop(browser, 'Near Shop');
  await owner.goto(`${APP}/en`);
  await openSetting(owner, en, 'branches');
  await owner.getByRole('button', { name: en.branches.edit }).click();
  await owner.getByRole('button', { name: en.branches.useMine }).click();
  await expect(owner.getByText(en.errors.LOCATION_REQUIRED)).toBeVisible();
  await owner.context().grantPermissions(['geolocation']);
  await owner.context().setGeolocation(TUNIS);
  await owner.getByRole('button', { name: en.branches.useMine }).click();
  await expect(owner.getByRole('link', { name: en.branches.seeMap })).toBeVisible();
  await expectNoOverflow(owner);
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  await owner.getByLabel(en.queues.maxDistance).fill('200');
  await save(owner);

  const customer = await visitor(browser);
  await customer.goto(scanUrl);
  await expect(customer.getByText(en.join.location)).toBeVisible();
  await customer.getByRole('button', { name: en.join.submit }).click();
  await expect(customer.getByText(en.errors.LOCATION_REQUIRED)).toBeVisible();
  await customer.context().grantPermissions(['geolocation']);
  await customer.context().setGeolocation(LA_MARSA);
  await customer.getByRole('button', { name: en.join.submit }).click();
  await expect(customer.getByText(en.errors.TOO_FAR)).toBeVisible();
  await customer.context().setGeolocation({ ...TUNIS, latitude: 36.807 });
  // Browsers may reuse a position for a minute
  await customer.reload();
  await join(customer);
});

test('two branches, a transfer, and the work of each person', async ({ browser }) => {
  const { owner, slug, scanUrl } = await proShop(browser, 'Two Places');
  await owner.goto(`${APP}/en`);
  await openSetting(owner, en, 'branches');
  await owner.getByRole('button', { name: en.branches.add }).click();
  await owner.getByLabel(en.branches.name).fill('La Marsa');
  await owner.getByLabel(en.branches.address).fill('12 Beach Road');
  await owner.getByRole('button', { name: en.branches.add }).click();
  await expect(owner.getByRole('heading', { name: 'La Marsa' })).toBeVisible();

  await owner.goto(`${APP}/en/queues`);
  await owner.getByRole('button', { name: en.queues.add }).click();
  await owner
    .getByLabel(new RegExp(`^${en.queues.name}`))
    .first()
    .fill('Blood tests');
  await owner
    .getByLabel(new RegExp(`^${en.queues.firstService}`))
    .first()
    .fill('Blood sample');
  await owner.getByLabel(en.queues.branch).selectOption({ label: 'La Marsa' });
  await owner.getByRole('button', { name: en.queues.create }).click();
  await expect(owner).toHaveURL(/\/queues\/\w+$/);
  const bloodId = owner.url().split('/').at(-1)!;
  await call(owner, 'POST', `/queues/${bloodId}/open`);
  const visitorPage = await visitor(browser);
  await visitorPage.goto(scanUrl.replace(/\/t\/.*/, `/en/q/${slug}`));
  await expect(visitorPage.getByRole('heading', { name: 'La Marsa' })).toBeVisible();
  await expect(visitorPage.getByText('12 Beach Road')).toBeVisible();
  await expectNoOverflow(visitorPage);

  const customer = await visitor(browser);
  await customer.goto(scanUrl);
  await customer.getByLabel(en.join.name).fill('Amina');
  await join(customer);
  await owner.goto(`${APP}/en/console`);
  await owner.getByRole('button', { name: 'Call 1' }).click();
  await owner.getByRole('button', { name: en.console.arrived }).click();
  await expect(customer.getByText(en.ticket.SERVING)).toBeVisible();
  await owner.getByText(en.console.transfer).click();
  await owner.getByLabel(en.console.transferTo).selectOption({ label: 'Blood sample' });
  await expectNoOverflow(owner);
  await owner.getByRole('button', { name: en.console.send }).click();
  await expect(owner.getByText(en.console.free)).toBeVisible();
  // The customer's page follows, with the new names
  await expect(customer.getByText('Blood tests · Blood sample')).toBeVisible();

  await owner.getByLabel(en.console.queue, { exact: true }).selectOption({ label: 'Blood tests' });
  await owner.getByRole('button', { name: 'Call 1' }).click();
  await owner.getByRole('button', { name: en.console.arrived }).click();
  await owner.getByRole('button', { name: en.console.finish }).click();
  await expect(customer.getByText(en.ticket.SERVED)).toBeVisible();
  await owner.goto(`${APP}/en`);
  await expect(owner.getByRole('row', { name: /^Test 1 0/ })).toBeVisible();
  const file = owner.waitForEvent('download');
  await owner.getByRole('button', { name: en.stats.export }).click();
  const csv = readFileSync(await (await file).path(), 'utf8');
  expect(csv).toContain('La Marsa,Blood tests,Blood sample,SERVED,QR');
  expect(csv).not.toContain('Amina');
  await expectNoOverflow(owner);
});

test('the TV rings, reads the number out, and shows pictures', async ({ browser }) => {
  const { owner, queue, callNext } = await proShop(browser, 'Loud Shop');
  await owner.goto(`${APP}/en/queues/${queue.id}`);
  const voices = owner.getByRole('group', { name: en.queues.voices });
  await voices.getByLabel('العربية').check();
  await voices.getByLabel('Français').check();
  await save(owner);
  await owner.getByRole('button', { name: en.tv.create }).click();
  const link = await owner.getByText(/\/display#/).innerText();

  await owner.goto(`${APP}/en/business`);
  await owner
    .locator('section', { hasText: en.tv.slidesText })
    .locator('input[type=file]')
    .setInputFiles({ name: 'offer.png', mimeType: 'image/png', buffer: PIXEL });
  await expect(owner.getByRole('img', { name: 'Picture 1' })).toBeVisible();
  await owner.getByLabel(en.look.hideBranding).check();
  const look = owner.locator('section', { hasText: en.look.hideBranding });
  await look.getByRole('button', { name: en.common.save }).click();
  await expect(look.getByText(en.common.saved)).toBeVisible();
  await expectNoOverflow(owner);

  const tv = await visitor(browser);
  await tv.setViewportSize({ width: 1280, height: 720 });
  // This machine's voices are not known: one French voice, and no Arabic one
  await tv.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    speechSynthesis.getVoices = () =>
      [{ lang: 'fr-FR', name: 'Test' }] as unknown as SpeechSynthesisVoice[];
    window.SpeechSynthesisUtterance = class {
      constructor(readonly text: string) {}
    } as unknown as typeof SpeechSynthesisUtterance;
    speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });
  await tv.goto(link);
  await tv.getByRole('button', { name: en.display.soundOn }).click();
  await expect(tv.getByText('No voice on this device: العربية')).toBeVisible();
  await expect(tv.locator('img[src*="/slides/"]')).toBeVisible();
  await expect(tv.getByText('Dowr', { exact: true })).toHaveCount(0);

  await call(owner, 'POST', `/queues/${queue.id}/tickets`, { customerName: 'Amina' });
  await callNext();
  const spoken = () => tv.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
  await expect.poll(spoken).toEqual(['Numéro 1, Chair 1']);
  await tv.waitForTimeout(500);
  expect(await spoken()).toHaveLength(1);
});
