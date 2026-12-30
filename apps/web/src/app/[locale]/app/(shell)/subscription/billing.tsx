'use client';

import type { BillingDetails, BusinessDetails } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Row, Rows } from '@/components/ui/rows';
import { Section } from '@/components/ui/section';
import { api } from '@/lib/api';

const CHECK_MS = 10_000;

/** "49.500" → "49.5", "49.000" → "49". */
export const shortAmount = (amount: string) => String(Number(amount));

/** Leaves for the payment page of the provider. */
export function PayButtons({
  business,
  prices,
}: {
  business: BusinessDetails;
  prices: NonNullable<BillingDetails['prices']>;
}) {
  const t = useTranslations('billing');
  const errorText = useErrorText();
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function pay(months: 1 | 12) {
    setIsLeaving(true);
    setError(null);
    try {
      const path = `/businesses/${business.id}/payments`;
      const { url } = await api<{ url: string }>(path, { method: 'POST', body: { months } });
      window.location.assign(url);
    } catch (problem) {
      setError(problem);
      setIsLeaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <Button disabled={isLeaving} onClick={() => pay(1)}>
          {t('payMonth', { price: shortAmount(prices.month) })}
        </Button>
        <Button variant="outline" disabled={isLeaving} onClick={() => pay(12)}>
          {t('payYear', { price: shortAmount(prices.year) })}
        </Button>
      </div>
      <p className="text-muted max-w-prose text-sm">{t('once')}</p>
      {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
    </div>
  );
}

/** Asks again until the payment arrives: the provider may confirm it after the customer is back. */
export function PendingPayment({
  business,
  pending,
  onChange,
}: {
  business: BusinessDetails;
  pending: NonNullable<BillingDetails['pending']>;
  onChange: () => void;
}) {
  const t = useTranslations('billing');
  const path = `/businesses/${business.id}/payments/check`;

  useEffect(() => {
    let isOpen = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      // A failed check is not a failed payment: the next one tries again
      const found = await api<BillingDetails>(path, { method: 'POST' }).catch(() => null);
      if (isOpen && found && !found.pending) onChange();
    };
    void check();
    const timer = setInterval(check, CHECK_MS);
    return () => {
      isOpen = false;
      clearInterval(timer);
    };
  }, [path, onChange]);

  return (
    <Section title={t('pending')}>
      <div role="status" className="space-y-4">
        <p className="max-w-prose">{t('pendingText', { price: shortAmount(pending.amountTnd) })}</p>
        <a href={pending.url} className={buttonVariants({ variant: 'outline' })}>
          {t('continue')}
        </a>
      </div>
    </Section>
  );
}

export function PlanHistory({
  business,
  changes,
}: {
  business: BusinessDetails;
  changes: BillingDetails['changes'];
}) {
  const t = useTranslations('billing');
  const plans = useTranslations('plan');
  const format = useFormatter();
  const day = (date: string) =>
    format.dateTime(new Date(date), { dateStyle: 'medium', timeZone: business.timezone });
  if (changes.length === 0) return null;
  return (
    <Section title={t('history')} flush>
      <Rows>
        {changes.map(({ id, plan, validUntil, amountTnd, createdAt }) => (
          <Row key={id} className="flex items-baseline justify-between gap-4">
            <span>
              <bdi className="text-muted block text-sm">{day(createdAt)}</bdi>
              {plans(plan)}
              {validUntil && (
                <span className="text-muted block text-sm">
                  {plans('until', { date: day(validUntil) })}
                </span>
              )}
            </span>
            {amountTnd && (
              <span className="shrink-0 font-semibold tabular-nums">
                {t('amount', { price: shortAmount(amountTnd) })}
              </span>
            )}
          </Row>
        ))}
      </Rows>
    </Section>
  );
}
