import { randomInt } from 'node:crypto';

/** "Salon Élégance" → "salon-elegance". Names without Latin letters get a random slug. */
export function slugify(name: string, withSuffix: boolean) {
  const base = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (base.length >= 3 && !withSuffix) return base;
  return `${base || 'shop'}-${randomInt(36 ** 5)
    .toString(36)
    .padStart(5, '0')}`;
}
