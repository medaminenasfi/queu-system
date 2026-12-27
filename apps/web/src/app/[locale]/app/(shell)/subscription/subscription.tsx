'use client';

import {
  type BillingDetails,
  type BusinessDetails,
  PLAN_LIMITS,
  type PlanUsage,
} from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { PlanFeatures, ProPrice } from '@/components/plan-features';
import { Alert, useErrorText } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import type { SiteConfig } from '@/lib/site-config';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { PlanSummary } from '../business/plan-summary';
import { PayButtons, PendingPayment, PlanHistory } from './billing';
import { ContactButtons } from './contact-buttons';
import { Credits } from './credits';

const LIMITS = ['queues', 'services', 'counters', 'members', 'branches', 'ticketsPerDay'] as const;

export function Subscription({ config }: { config: SiteConfig }) {
  const nav = useTranslations('nav');
  const t = useTranslations('subscription');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { data: business, error, reload } = useBusiness();
  const { data: usage } = useApi<PlanUsage>(business ? `/businesses/${business.id}/usage` : null);
  const { data: billing, reload: reloadBilling } = useApi<BillingDetails>(
    business ? `/businesses/${business.id}/billing` : null,
  );
  const refresh = useCallback(() => {
    reload();
    reloadBilling();
  }, [reload, reloadBilling]);

  return (
    <>
      <PageTitle>{nav('subscription')}</PageTitle>
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {!business && !error && <p className="text-muted">{common('loading')}</p>}
      {business && (
        <div className="space-y-6">
          <PlanSummary business={business} />
          {billing?.pending && (
            <PendingPayment business={business} pending={billing.pending} onChange={refresh} />
          )}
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
          <Offer business={business} config={config} prices={billing?.prices ?? null} />
          {business.plan === 'PRO' && <Credits business={business} config={config} />}
          {billing && <PlanHistory business={business} changes={billing.changes} />}
        </div>
      )}
    </>
  );
}

function Offer({
  business,
  config,
  prices,
}: {
  business: BusinessDetails;
  config: SiteConfig;
  prices: BillingDetails['prices'];
}) {
  const t = useTranslations('subscription');
  const renews = business.plan === 'PRO';
  // Without an end date there is nothing to extend
  if (renews && !business.planUntil) return null;
  return (
    <Section title={t(renews ? 'renew' : 'upgrade')}>
      <div className="space-y-5">
        <ProPrice price={config.proPrice} />
        {!renews && <PlanFeatures plan="PRO" config={config} />}
        {prices && <PayButtons business={business} prices={prices} />}
        <p className="text-muted max-w-prose">{t(prices ? 'orContact' : 'how')}</p>
        <ContactButtons config={config} text={t('message', { business: business.name })} />
      </div>
    </Section>
  );
}
