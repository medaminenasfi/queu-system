'use client';

import {
  type BusinessDetails,
  type CreditDetails,
  type EntryPointSummary,
  LOW_CREDITS,
  type QueueSetup,
} from '@dowr/shared';
import { Circle, CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSession } from '@/components/session-provider';
import { buttonVariants } from '@/components/ui/button';
import { PageTitle, Section } from '@/components/ui/section';
import { Link } from '@/i18n/navigation';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { NewBusiness } from './new-business/new-business';
import { Stats } from './stats';

export function Home() {
  const t = useTranslations('dashboard');
  const { me, current } = useSession();
  if (!current) return <NewBusiness />;

  return (
    <>
      <PageTitle>{t('hello', { name: me.name })}</PageTitle>
      <Section title={current.business.name}>
        <Link href="/console" className={buttonVariants({ className: 'w-full sm:w-auto' })}>
          {t('openConsole')}
        </Link>
      </Section>
      {current.role === 'OWNER' && <Checklist businessId={current.business.id} />}
      {current.role !== 'STAFF' && <Activity isOwner={current.role === 'OWNER'} />}
    </>
  );
}

function Activity({ isOwner }: { isOwner: boolean }) {
  const { data } = useBusiness();
  if (!data) return null;
  return (
    <div className="mt-6 space-y-6">
      {isOwner && data.plan === 'PRO' && <LowCredits businessId={data.id} />}
      <Stats key={data.id} business={data} />
    </div>
  );
}

function LowCredits({ businessId }: { businessId: string }) {
  const t = useTranslations('credits');
  const { data } = useApi<CreditDetails>(`/businesses/${businessId}/credits`);
  if (!data?.available || !data.inUse || data.balance >= LOW_CREDITS) return null;
  return (
    <p className="border-accent bg-accent/15 rounded-lg border px-4 py-3">
      {t('low', { count: data.balance })}{' '}
      <Link href="/subscription" className="text-primary font-medium underline">
        {t('seeCredits')}
      </Link>
    </p>
  );
}

/** The way from a new account to the first customer. Disappears when everything is done. */
function Checklist({ businessId }: { businessId: string }) {
  const t = useTranslations('dashboard');
  const base = `/businesses/${businessId}`;
  const { data: setup } = useApi<QueueSetup>(`${base}/queues`);
  const { data: codes } = useApi<EntryPointSummary[]>(`${base}/entry-points`);
  const { data: business } = useApi<BusinessDetails>(base);
  if (!setup || !codes || !business) return null;
  const steps = [
    { key: 'stepQueue', href: '/queues', done: setup.queues.length > 0 },
    { key: 'stepHours', href: '/business', done: business.openingHours !== null },
    { key: 'stepCode', href: '/entry-points', done: codes.length > 0 },
    {
      key: 'stepOpen',
      href: '/console',
      done: setup.queues.some((queue) => queue.state === 'OPEN'),
    },
  ] as const;
  if (steps.every((step) => step.done)) return null;

  return (
    <div className="mt-6">
      <Section title={t('checklist')}>
        <ol className="divide-border divide-y">
          {steps.map(({ key, href, done }) => (
            <li key={key}>
              <Link href={href} className="flex min-h-13 items-center gap-3 py-2">
                {done ? (
                  <CircleCheck aria-label={t('done')} className="text-primary size-6 shrink-0" />
                ) : (
                  <Circle aria-hidden className="text-muted size-6 shrink-0" />
                )}
                <span className={done ? 'text-muted' : 'font-medium'}>{t(key)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}
