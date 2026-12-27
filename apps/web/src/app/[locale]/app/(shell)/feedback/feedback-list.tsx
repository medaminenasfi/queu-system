'use client';

import { type FeedbackItem, localize } from '@dowr/shared';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Stars } from '@/components/stars';
import { Alert, useErrorText } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';

export function FeedbackList() {
  const t = useTranslations('feedback');
  const nav = useTranslations('nav');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const format = useFormatter();
  const locale = useLocale();
  const { data: business, error: businessError } = useBusiness();
  const isPro = business?.plan === 'PRO';
  const { data, error } = useApi<FeedbackItem[]>(
    isPro ? `/businesses/${business.id}/feedback` : null,
  );
  const problem = businessError ?? error;

  return (
    <>
      <PageTitle>{nav('feedback')}</PageTitle>
      {problem && <Alert kind="error">{errorText(problem)}</Alert>}
      {!problem && (!business || (isPro && !data)) && (
        <p className="text-muted">{common('loading')}</p>
      )}
      {business && !isPro && <UpgradeNote>{t('upgrade')}</UpgradeNote>}
      {data && (
        <>
          <p className="text-muted mb-6 max-w-prose">{t('intro')}</p>
          {data.length === 0 && <p>{t('empty')}</p>}
          <ul className="space-y-3">
            {data.map(({ id, rating, comment, service, createdAt }) => (
              <li key={id} className="border-border bg-surface rounded-xl border p-4">
                {rating !== null && (
                  <p>
                    <Stars rating={rating} />
                    <span className="sr-only">{t('stars', { count: rating })}</span>
                  </p>
                )}
                <p className={comment ? 'my-1 whitespace-pre-line' : 'text-muted my-1'}>
                  {comment ? <bdi>{comment}</bdi> : t('noComment')}
                </p>
                <p className="text-muted text-sm">
                  <bdi>{localize(service, locale)}</bdi>
                  {' · '}
                  <bdi>
                    {format.dateTime(new Date(createdAt), {
                      dateStyle: 'medium',
                      timeZone: business?.timezone,
                    })}
                  </bdi>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
