'use client';

import { type FeedbackItem, localize } from '@dowr/shared';
import { MessageSquare } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Stars } from '@/components/stars';
import { Alert, EmptyState, Loading } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Row, Rows } from '@/components/ui/rows';
import { PageHeader, Panel } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';

export function FeedbackList() {
  const t = useTranslations('feedback');
  const nav = useTranslations('nav');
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
      <PageHeader
        title={nav('feedback')}
        description={isPro ? t('intro') : undefined}
        back={{ href: '/settings', label: nav('settings') }}
      />
      {problem && <Alert kind="error">{errorText(problem)}</Alert>}
      {!problem && (!business || (isPro && !data)) && <Loading shape="panel" />}
      {business && !isPro && (
        <Panel>
          <UpgradeNote>{t('upgrade')}</UpgradeNote>
        </Panel>
      )}
      {data && (
        <Panel className="overflow-hidden p-0 sm:p-0">
          {data.length === 0 && <EmptyState icon={MessageSquare} title={t('empty')} />}
          <Rows>
            {data.map(({ id, rating, comment, service, createdAt }) => (
              <Row
                key={id}
                className="grid gap-x-8 gap-y-1.5 py-5 md:grid-cols-[11rem_minmax(0,1fr)]"
              >
                <div>
                  {rating !== null && (
                    <p>
                      <Stars rating={rating} />
                      <span className="sr-only">{t('stars', { count: rating })}</span>
                    </p>
                  )}
                  <p className="text-muted mt-1 text-sm">
                    <bdi>
                      {format.dateTime(new Date(createdAt), {
                        dateStyle: 'medium',
                        timeZone: business?.timezone,
                      })}
                    </bdi>
                  </p>
                </div>
                <div>
                  <p className={comment ? 'max-w-prose whitespace-pre-line' : 'text-muted'}>
                    {comment ? <bdi>{comment}</bdi> : t('noComment')}
                  </p>
                  <p className="text-muted mt-1 text-sm">
                    <bdi>{localize(service, locale)}</bdi>
                  </p>
                </div>
              </Row>
            ))}
          </Rows>
        </Panel>
      )}
    </>
  );
}
