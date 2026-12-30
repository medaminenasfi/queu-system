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
import { Alert, Loading } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Meter } from '@/components/ui/meter';
import { PageHeader, Section } from '@/components/ui/section';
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
      <PageHeader
        title={nav('subscription')}
        back={{ href: '/settings', label: nav('settings') }}
      />
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {!business && !error && <Loading shape="panel" />}
      {business && (
        <div className="grid gap-8 lg:grid-cols-2 lg:items-start xl:gap-10">
          <div className="space-y-8">
            <PlanSummary business={business} />
            {billing?.pending && (
              <PendingPayment business={business} pending={billing.pending} onChange={refresh} />
            )}
            {usage && (
              <Section title={t('usage')}>
                <dl className="space-y-4">
                  {LIMITS.map((key) => {
                    const limit = PLAN_LIMITS[business.plan][key];
                    const used = usage[key];
                    return (
                      <div
                        key={key}
                        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5"
                      >
                        <dt>{t(key)}</dt>
                        <dd className="font-semibold tabular-nums">
                          {limit === null ? t('noLimit', { used }) : t('of', { used, limit })}
                        </dd>
                        {limit !== null && (
                          <dd aria-hidden className="w-full">
                            <Meter value={used / limit} />
                          </dd>
                        )}
                      </div>
                    );
                  })}
                </dl>
              </Section>
            )}
          </div>
          <div className="space-y-8">
            <Offer business={business} config={config} prices={billing?.prices ?? null} />
            {business.plan === 'PRO' && <Credits business={business} config={config} />}
            {billing && <PlanHistory business={business} changes={billing.changes} />}
          </div>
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
        <ContactButtons
          quiet={prices !== null}
          config={config}
          text={t('message', { business: business.name })}
        />
      </div>
    </Section>
  );
}
