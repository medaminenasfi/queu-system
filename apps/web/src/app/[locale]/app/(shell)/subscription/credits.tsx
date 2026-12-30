'use client';

import type { BusinessDetails, CreditDetails } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import type { SiteConfig } from '@/lib/site-config';
import { useApi } from '@/lib/use-api';
import { ContactButtons } from './contact-buttons';

export function Credits({ business, config }: { business: BusinessDetails; config: SiteConfig }) {
  const t = useTranslations('credits');
  const errorText = useErrorText();
  const format = useFormatter();
  const { data, error } = useApi<CreditDetails>(`/businesses/${business.id}/credits`);
  return (
    <Section title={t('title')}>
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {data && (
        <div className="space-y-4">
          <p className="font-display text-3xl leading-tight font-semibold">
            {t('balance', { count: data.balance })}
          </p>
          <p className="text-muted max-w-prose">{t(data.available ? 'text' : 'unavailable')}</p>
          {data.available && (
            <ContactButtons quiet config={config} text={t('askSms', { business: business.name })} />
          )}
          {data.entries.length > 0 && (
            <details className="disclosure">
              <summary>{t('history')}</summary>
              <ul className="divide-border-subtle divide-y text-sm">
                {data.entries.map(({ id, delta, reason, balance, createdAt }) => (
                  <li key={id} className="flex items-baseline justify-between gap-4 py-2">
                    <span>
                      {t(reason)}
                      <bdi className="text-muted block">
                        {format.dateTime(new Date(createdAt), {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: business.timezone,
                        })}
                      </bdi>
                    </span>
                    <span dir="ltr" className="shrink-0 font-semibold tabular-nums">
                      {format.number(delta, { signDisplay: 'always' })} → {balance}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </Section>
  );
}
