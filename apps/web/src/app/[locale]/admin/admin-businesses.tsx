'use client';

import type { AdminBusiness } from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert, controlClass, useErrorText } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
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
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3">
          <span className="text-primary text-2xl font-bold">Dowr</span>
          <div className="flex gap-2">
            <LocaleSwitcher />
            <Button
              variant="outline"
              className="px-3"
              onClick={() =>
                api('/auth/logout', { method: 'POST' }).then(() => router.replace('/login'))
              }
            >
              {t('logout')}
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8">
        {me.isSuperAdmin ? (
          <>
            <PageTitle>{t('title')}</PageTitle>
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
                className={controlClass}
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
  const common = useTranslations('common');
  const errorText = useErrorText();
  const [showMore, setShowMore] = useState(false);
  const query = new URLSearchParams({ search, ...(cursor && { cursor }) });
  const { data, error, reload } = useApi<List>(`/admin/businesses?${query}`);

  if (error) return <Alert kind="error">{errorText(error)}</Alert>;
  if (!data) return <p className="text-muted">{common('loading')}</p>;
  if (data.items.length === 0) return <p className="text-muted">{t('none')}</p>;
  return (
    <>
      <ul className="space-y-3">
        {data.items.map((business) => (
          <BusinessRow key={business.id} business={business} onChange={reload} />
        ))}
      </ul>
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
    <li className="border-border bg-surface rounded-xl border p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-medium">{business.name}</p>
          <p className="text-muted text-sm break-all">
            <bdi>{business.ownerEmail}</bdi> · {t('people', { count: business.members })}
          </p>
          <p className="mt-1 text-sm">
            {plan(business.plan)}
            {until &&
              ` · ${plan('until', { date: format.dateTime(until, { dateStyle: 'medium' }) })}`}
          </p>
        </div>
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {t(open ? 'close' : 'manage')}
        </Button>
      </div>
      {open && <PlanEditor business={business} onChange={onChange} />}
    </li>
  );
}
