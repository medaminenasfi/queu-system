'use client';

import { type BusinessDetails, PLAN_LIMITS, type PlanUsage } from '@dowr/shared';
import { Mail, MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PlanFeatures, ProPrice } from '@/components/plan-features';
import { buttonVariants } from '@/components/ui/button';
import { Alert, useErrorText } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import type { SiteConfig } from '@/lib/site-config';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { PlanSummary } from '../business/plan-summary';

const LIMITS = ['queues', 'services', 'counters', 'members', 'ticketsPerDay'] as const;

export function Subscription({ config }: { config: SiteConfig }) {
  const nav = useTranslations('nav');
  const t = useTranslations('subscription');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { data: business, error } = useBusiness();
  const { data: usage } = useApi<PlanUsage>(business ? `/businesses/${business.id}/usage` : null);

  return (
    <>
      <PageTitle>{nav('subscription')}</PageTitle>
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {!business && !error && <p className="text-muted">{common('loading')}</p>}
      {business && (
        <div className="space-y-6">
          <PlanSummary business={business} />
          {usage && (
            <Section title={t('usage')}>
              <dl className="divide-border divide-y">
                {LIMITS.map((key) => {
                  const limit = PLAN_LIMITS[business.plan][key];
                  const used = usage[key];
                  return (
                    <div key={key} className="flex items-center justify-between gap-4 py-2.5">
                      <dt>{t(key)}</dt>
                      <dd className="font-medium">
                        {limit === null ? t('noLimit', { used }) : t('of', { used, limit })}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </Section>
          )}
          <Offer business={business} config={config} />
        </div>
      )}
    </>
  );
}

function Offer({ business, config }: { business: BusinessDetails; config: SiteConfig }) {
  const t = useTranslations('subscription');
  const text = encodeURIComponent(t('message', { business: business.name }));
  const renews = business.plan === 'PRO';
  // Without an end date there is nothing to extend
  if (renews && !business.planUntil) return null;
  return (
    <Section title={t(renews ? 'renew' : 'upgrade')}>
      <div className="space-y-5">
        <ProPrice price={config.proPrice} />
        {!renews && <PlanFeatures plan="PRO" />}
        <p className="text-muted max-w-prose">{t('how')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          {config.whatsapp && (
            <a
              href={`https://wa.me/${config.whatsapp}?text=${text}`}
              target="_blank"
              rel="noreferrer"
              className={buttonVariants()}
            >
              <MessageCircle aria-hidden className="size-5" />
              {t('whatsapp')}
            </a>
          )}
          {config.email && (
            <a
              href={`mailto:${config.email}?subject=Pro%20Ultimate&body=${text}`}
              className={buttonVariants({ variant: config.whatsapp ? 'outline' : 'primary' })}
            >
              <Mail aria-hidden className="size-5" />
              {t('email')}
            </a>
          )}
        </div>
      </div>
    </Section>
  );
}
