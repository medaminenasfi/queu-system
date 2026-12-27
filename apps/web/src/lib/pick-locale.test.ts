import { expect, it } from 'vitest';
import { pickLocale } from './pick-locale';

it.each([
  ['ar-TN,ar;q=0.9,fr;q=0.8', ['fr', 'ar'], 'ar'],
  ['de,en;q=0.5,fr;q=0.9', ['en', 'fr'], 'fr'],
  ['en-US', ['ar', 'fr'], 'ar'],
  [null, ['ar'], 'ar'],
  ['garbage;;q=x', [], 'fr'],
] as const)('%s with %s gives %s', (header, offered, expected) => {
  expect(pickLocale(header, [...offered])).toBe(expected);
});
