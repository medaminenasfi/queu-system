import { readFileSync } from 'node:fs';
import { BRAND, DEFAULT_COLOR, type PublicBusiness } from '@dowr/shared';
import { expect, test } from 'vitest';
import { brandStyle } from './brand';

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
const business = (color: string | null) => ({ color }) as PublicBusiness;

test('posters and emails use the same colours as the screens', () => {
  for (const [name, value] of Object.entries(BRAND)) expect(css).toContain(`--${name}: ${value};`);
});

test('a business that never chose a colour gets the one of Dowr', () => {
  expect(brandStyle(business(null))).toBeUndefined();
  expect(brandStyle(business(DEFAULT_COLOR))).toBeUndefined();
  expect(brandStyle(business('#7a1f5c'))).toEqual({ '--primary': '#7a1f5c' });
});
