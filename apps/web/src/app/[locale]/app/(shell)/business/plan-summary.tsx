import type { BusinessDetails } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

/** The plan in one line. Pro Ultimate wears the enamel. */
export function PlanSummary({ business }: { business: BusinessDetails }) {
  const t = useTranslations('plan');
  const format = useFormatter();
  const { plan, planUntil, timezone } = business;
  const isPro = plan === 'PRO';
  const date =
    isPro && planUntil
      ? format.dateTime(new Date(planUntil), { dateStyle: 'long', timeZone: timezone })
      : null;

  return (
    <section
      data-inverse={isPro || undefined}
      className={cn(
        'rounded-xl p-2',
        isPro ? 'bg-primary text-primary-foreground' : 'border-border bg-surface border',
      )}
    >
      <div
        className={cn(
          'rounded-md border-2 px-4 py-4 sm:px-5 sm:py-5',
          isPro ? 'border-white/90' : 'border-transparent',
        )}
      >
        <h2 className={cn('font-sans font-semibold', !isPro && 'text-muted')}>{t('title')}</h2>
        <p className="font-display text-3xl leading-tight font-semibold">{t(plan)}</p>
        {date && <p className="mt-1">{t('until', { date })}</p>}
      </div>
    </section>
  );
}
