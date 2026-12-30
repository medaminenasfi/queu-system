import { PLAN_LIMITS, type Plan, YEAR_IN_MONTHS_PAID } from '@dowr/shared';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import type { SiteConfig } from '@/lib/site-config';

/** The numbers come from the limits the API enforces. Only list what is built. */
export function PlanFeatures({
  plan,
  config,
  columns = false,
}: {
  plan: Plan;
  config: SiteConfig;
  /** Two columns where there is room. */
  columns?: boolean;
}) {
  const t = useTranslations('plans');
  const { FREE } = PLAN_LIMITS;
  const items =
    plan === 'FREE'
      ? [
          t('queues', { count: FREE.queues }),
          t('services', { count: FREE.services }),
          t('counters', { count: FREE.counters }),
          t('members', { count: FREE.members }),
          t('ticketsPerDay', { count: FREE.ticketsPerDay }),
          t('qr'),
          t('live'),
          t('walkIn'),
          t('today'),
        ]
      : [
          t('unlimited'),
          t('push'),
          t('tv'),
          t('stats'),
          t('thanks'),
          t('choose'),
          t('colors'),
          t('control'),
          t('order'),
          t('transfer'),
          t('remote'),
          t('branches'),
          // Only promised once Dowr is connected to the service
          ...(config.sms ? [t('sms')] : []),
          ...(config.whatsappAlerts ? [t('whatsapp')] : []),
        ];
  return (
    <ul className={cn('grid gap-x-8 gap-y-3', columns && 'sm:grid-cols-2')}>
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Check aria-hidden className="text-success mt-0.5 size-5 shrink-0" />
          {item}
        </li>
      ))}
    </ul>
  );
}

export function ProPrice({ price }: { price: number | null }) {
  const t = useTranslations('plans');
  if (price === null) return <p className="text-lg font-semibold">{t('ask')}</p>;
  return (
    <div>
      <p className="font-display text-4xl leading-tight font-semibold">{t('month', { price })}</p>
      <p className="mt-1 opacity-90">{t('year', { price: price * YEAR_IN_MONTHS_PAID })}</p>
    </div>
  );
}
