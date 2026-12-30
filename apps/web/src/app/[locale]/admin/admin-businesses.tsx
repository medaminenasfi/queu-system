'use client';

import type { AdminBusiness } from '@dowr/shared';
import { LogOut, SearchX } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert, EmptyState, Loading } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Logo } from '@/components/ui/plate';
import { Row, Rows } from '@/components/ui/rows';
import { PageHeader, Panel } from '@/components/ui/section';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';
import { PlanEditor } from './plan-editor';

interface List {
  items: AdminBusiness[];
  nextCursor: string | null;
}

export function AdminBusinesses() {
  const t = useTranslations('admin');
  const router = useRouter();
  const { me } = useSession();
  const [search, setSearch] = useState('');

  return (
    <>
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3 sm:px-8">
          <Logo className="text-xl" />
          <div className="flex gap-2">
            <LocaleSwitcher />
            <Button
              variant="outline"
              className="max-sm:px-3"
              onClick={() =>
                api('/auth/logout', { method: 'POST' }).then(() => router.replace('/login'))
              }
            >
              <LogOut aria-hidden className="size-5 rtl:rotate-180" />
              <span className="max-sm:sr-only">{t('logout')}</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:py-12">
        {me.isSuperAdmin ? (
          <>
            <PageHeader title={t('title')} />
            <form
              role="search"
              className="mb-6 flex max-w-xl gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(String(new FormData(event.currentTarget).get('search')));
              }}
            >
              <input
                name="search"
                type="search"
                aria-label={t('search')}
                placeholder={t('search')}
                className="control"
              />
              <Button type="submit">{t('searchAction')}</Button>
            </form>
            <Results key={search} search={search} />
          </>
        ) : (
          <Alert kind="error">{t('denied')}</Alert>
        )}
      </main>
    </>
  );
}

/** One page of results; "more" renders the next page below. */
function Results({ search, cursor }: { search: string; cursor?: string }) {
  const t = useTranslations('admin');
  const errorText = useErrorText();
  const [showMore, setShowMore] = useState(false);
  const query = new URLSearchParams({ search, ...(cursor && { cursor }) });
  const { data, error, reload } = useApi<List>(`/admin/businesses?${query}`);

  if (error) return <Alert kind="error">{errorText(error)}</Alert>;
  if (!data) return <Loading shape="rows" />;
  if (data.items.length === 0) {
    return (
      <Panel>
        <EmptyState icon={SearchX} title={t('none')} />
      </Panel>
    );
  }
  return (
    <>
      <Panel className="overflow-hidden p-0 sm:p-0">
        <Rows>
          {data.items.map((business) => (
            <BusinessRow key={business.id} business={business} onChange={reload} />
          ))}
        </Rows>
      </Panel>
      {data.nextCursor &&
        (showMore ? (
          <div className="mt-3">
            <Results search={search} cursor={data.nextCursor} />
          </div>
        ) : (
          <Button variant="outline" className="mt-4" onClick={() => setShowMore(true)}>
            {t('more')}
          </Button>
        ))}
    </>
  );
}

function BusinessRow({ business, onChange }: { business: AdminBusiness; onChange: () => void }) {
  const t = useTranslations('admin');
  const plan = useTranslations('plan');
  const format = useFormatter();
  const [open, setOpen] = useState(false);
  const until = business.planUntil && new Date(business.planUntil);

  return (
    <Row className="py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
            {business.name}
            <span
              className={cn(
                'text-caption rounded-md px-2 py-0.5',
                business.plan === 'PRO'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-sunken text-secondary',
              )}
            >
              {plan(business.plan)}
            </span>
          </p>
          <p className="text-muted text-sm break-all">
            <bdi>{business.ownerEmail}</bdi> · {t('people', { count: business.members })}
          </p>
          {until && (
            <p className="mt-0.5 text-sm">
              {plan('until', { date: format.dateTime(until, { dateStyle: 'medium' }) })}
            </p>
          )}
        </div>
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(open ? 'close' : 'manage')}
        </Button>
      </div>
      {open && <PlanEditor business={business} onChange={onChange} />}
    </Row>
  );
}
