import type { BusinessDetails } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { Section } from '@/components/ui/section';

export function PlanSummary({ business }: { business: BusinessDetails }) {
  const t = useTranslations('plan');
  const format = useFormatter();
  const { plan, planUntil, timezone } = business;
  const date =
    plan === 'PRO' && planUntil
      ? format.dateTime(new Date(planUntil), { dateStyle: 'long', timeZone: timezone })
      : null;

  return (
    <Section title={t('title')}>
      <p className="text-lg font-medium">{t(plan)}</p>
      {date && <p className="text-muted">{t('until', { date })}</p>}
    </Section>
  );
}
