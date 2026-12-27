import { expect, test } from '@playwright/test';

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
