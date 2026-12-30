'use client';

import {
  type BusinessDetails,
  type CreditDetails,
  type EntryPointSummary,
  localize,
  LOW_CREDITS,
  type QueueSetup,
} from '@dowr/shared';
import { Check, ChevronRight, Megaphone } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSession } from '@/components/session-provider';
import { buttonVariants } from '@/components/ui/button';
import { Loading, Notice } from '@/components/ui/feedback';
import { LinkRow, Rows } from '@/components/ui/rows';
import { PageHeader, Section } from '@/components/ui/section';
import { StateBadge } from '@/components/ui/state-badge';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { rememberQueue } from './console/queue-choice';
import { NewBusiness } from './new-business/new-business';
import { Stats } from './stats';

export function Home() {
  const t = useTranslations('dashboard');
  const { me, current } = useSession();
  const businessId = current?.business.id;
  const { data: setup } = useApi<QueueSetup>(
    businessId ? `/businesses/${businessId}/queues` : null,
  );
  if (!current) return <NewBusiness />;

  return (
    <>
      <PageHeader
        title={current.business.name}
        description={t('hello', { name: me.name })}
        actions={
          <Link href="/console" className={buttonVariants({ size: 'lg' })}>
            <Megaphone aria-hidden className="size-5" />
            {t('openConsole')}
          </Link>
        }
      />
      <div className="space-y-8">
        {current.role === 'OWNER' && setup && (
          <Checklist businessId={current.business.id} setup={setup} />
        )}
        {setup && setup.queues.length > 0 && <Queues setup={setup} />}
        {current.role !== 'STAFF' && <Activity isOwner={current.role === 'OWNER'} />}
      </div>
    </>
  );
}

/** What customers find at the door right now. */
function Queues({ setup }: { setup: QueueSetup }) {
  const t = useTranslations('queues');
  const locale = useLocale();
  return (
    <Section title={t('title')} flush>
      <Rows>
        {setup.queues.map(({ id, name, state }) => (
          <LinkRow
            key={id}
            href="/console"
            onClick={() => rememberQueue(id)}
            title={localize(name, locale)}
            end={<StateBadge state={state} />}
          />
        ))}
      </Rows>
    </Section>
  );
}

function Activity({ isOwner }: { isOwner: boolean }) {
  const { data } = useBusiness();
  if (!data) return <Loading shape="panel" />;
  return (
    <>
      {isOwner && data.plan === 'PRO' && <LowCredits businessId={data.id} />}
      <Stats key={data.id} business={data} />
    </>
  );
}

function LowCredits({ businessId }: { businessId: string }) {
  const t = useTranslations('credits');
  const { data } = useApi<CreditDetails>(`/businesses/${businessId}/credits`);
  if (!data?.available || !data.inUse || data.balance >= LOW_CREDITS) return null;
  return (
    <Notice tone="warning">
      <p>
        {t('low', { count: data.balance })}{' '}
        <Link href="/subscription" className="link">
          {t('seeCredits')}
        </Link>
      </p>
    </Notice>
  );
}

/** The way from a new account to the first customer. Disappears when everything is done. */
function Checklist({ businessId, setup }: { businessId: string; setup: QueueSetup }) {
  const t = useTranslations('dashboard');
  const base = `/businesses/${businessId}`;
  const { data: codes } = useApi<EntryPointSummary[]>(`${base}/entry-points`);
  const { data: business } = useApi<BusinessDetails>(base);
  if (!codes || !business) return null;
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
  const next = steps.find((step) => !step.done);

  return (
    <Section title={t('checklist')} flush>
      <ol className="divide-border-subtle divide-y">
        {steps.map(({ key, href, done }, index) => {
          const isNext = key === next?.key;
          return (
            <li key={key}>
              <Link
                href={href}
                className={cn(
                  'hover:bg-background flex min-h-16 items-center gap-4 px-5 py-3 transition-colors sm:px-6',
                  isNext && 'bg-primary-soft hover:bg-primary-soft',
                )}
              >
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-md font-semibold',
                    done
                      ? 'bg-success-soft text-success-foreground'
                      : isNext
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-sunken text-secondary',
                  )}
                >
                  {done ? <Check aria-label={t('done')} className="size-5" /> : index + 1}
                </span>
                <span className={cn('flex-1', done ? 'text-muted' : 'font-semibold')}>
                  {t(key)}
                </span>
                {!done && (
                  <ChevronRight aria-hidden className="text-muted size-5 shrink-0 rtl:rotate-180" />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
