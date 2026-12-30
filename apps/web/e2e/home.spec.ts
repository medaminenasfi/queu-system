import { expect, test } from '@playwright/test';
import en from '../messages/en.json' with { type: 'json' };

const pages = [
  { locale: 'fr', dir: 'ltr', title: /prenez votre numéro/ },
  { locale: 'ar', dir: 'rtl', title: /خذ رقمك/ },
  { locale: 'en', dir: 'ltr', title: /get your number/ },
];

for (const { locale, dir, title } of pages) {
  test(`home page in ${locale} fits a phone`, async ({ page }) => {
    await page.goto(`/${locale}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
}

test('the language can be changed', async ({ page }) => {
  await page.goto('/fr');
  await page.getByRole('combobox').selectOption('ar');
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});

test('on a phone, the menu opens, closes with Escape and leads to the prices', async ({ page }) => {
  await page.goto('/en');
  const menu = page.getByRole('button', { name: en.common.menu });
  const pricing = page.getByRole('banner').getByRole('link', { name: en.footer.pricing });
  await expect(pricing).toBeHidden();
  await menu.click();
  await expect(pricing).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pricing).toBeHidden();
  await menu.click();
  await pricing.click();
  await expect(page.getByRole('heading', { level: 1, name: en.plans.title })).toBeVisible();
  await expect(pricing).toBeHidden();
});
