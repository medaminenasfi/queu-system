'use client';

import { waitRange } from '@dowr/shared';
import { useTranslations } from 'next-intl';

/** Always an estimate, never a promise. */
export function WaitTime({ minutes }: { minutes: number }) {
  const t = useTranslations('wait');
  if (minutes < 1) return t('soon');
  const { low, high } = waitRange(minutes);
  if (low === 0) return t('under', { high });
  if (high < 60) return t('range', { low, high });
  const duration = (value: number) =>
    t('duration', { hours: Math.floor(value / 60), minutes: value % 60 }).trim();
  return t('long', { low: duration(low), high: duration(high) });
}
