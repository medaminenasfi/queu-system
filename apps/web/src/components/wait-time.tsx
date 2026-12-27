'use client';

import { useTranslations } from 'next-intl';

/** Always an estimate, never a promise. */
export function WaitTime({ minutes }: { minutes: number }) {
  const t = useTranslations('wait');
  if (minutes < 1) return t('soon');
  // Nobody needs "about 23 min"
  const rounded = Math.max(5, Math.round(minutes / 5) * 5);
  if (rounded < 60) return t('minutes', { minutes: rounded });
  return t('hours', { hours: Math.floor(rounded / 60), minutes: rounded % 60 });
}
