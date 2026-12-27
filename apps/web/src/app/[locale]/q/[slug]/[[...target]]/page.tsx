import {
  type Locale,
  localize,
  type PublicBusiness,
  type PublicQueue,
  type PublicQueueSummary,
} from '@dowr/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { OpeningHours } from '@/components/opening-hours';
import { PublicShell } from '@/components/public-shell';
import { buttonVariants } from '@/components/ui/button';
import { WaitTime } from '@/components/wait-time';
import { Link, redirect } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api';
import { JoinForm } from './join-form';

type Props = PageProps<'/[locale]/q/[slug]/[[...target]]'>;
interface Listing {
  business: PublicBusiness;
  queues: PublicQueueSummary[];
}

const getListing = cache(async (slug: string) =>
  serverApi<Listing>(`/public/queues/${encodeURIComponent(slug)}`, await headers()),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const listing = await getListing((await params).slug);
  return { title: listing?.business.name, robots: { index: false } };
}

export default async function BusinessPage({ params }: Props) {
  const { locale: tag, slug, target } = await params;
  const locale = tag as Locale;
  setRequestLocale(locale);
  const t = await getTranslations('join');

  const queueId = target?.[0];
  if (queueId) {
    const path = `/public/queue/${encodeURIComponent(slug)}/${encodeURIComponent(queueId)}`;
    const queue = await serverApi<PublicQueue>(path, await headers());
    if (!queue) notFound();
    if (queue.myTicket) return redirect({ href: `/ticket/${queue.myTicket}`, locale });
    return <QueuePage queue={queue} locale={locale} />;
  }

  const listing = await getListing(slug);
  if (!listing) notFound();
  const { business, queues } = listing;
  if (queues.length === 1) return redirect({ href: `/q/${slug}/${queues[0]!.id}`, locale });
  return (
    <PublicShell business={business}>
      {queues.length === 0 ? (
        <p className="text-lg">{t('noQueue')}</p>
      ) : (
        <>
          <h1 className="mb-5 text-3xl font-semibold">{t('chooseQueue')}</h1>
          {byBranch(queues).map(({ branch, queues }) => (
            <section key={branch?.id ?? ''} className="mb-6">
              {branch && <h2 className="text-lg font-semibold">{branch.name}</h2>}
              {branch?.address && <p className="text-muted">{branch.address}</p>}
              <ul className="mt-3 space-y-3">
                {queues.map((queue) => (
                  <li key={queue.id}>
                    <Link
                      href={`/q/${slug}/${queue.id}`}
                      className="border-border bg-surface hover:border-primary block rounded-xl border p-4"
                    >
                      <span className="text-lg font-medium">{localize(queue.name, locale)}</span>
                      <span className="text-muted block">
                        {queue.blocked ? t(queue.blocked) : t('waiting', { count: queue.waiting })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </PublicShell>
  );
}

function byBranch(queues: PublicQueueSummary[]) {
  const groups = new Map<string, PublicQueueSummary[]>();
  for (const queue of queues) {
    const id = queue.branch?.id ?? '';
    groups.set(id, [...(groups.get(id) ?? []), queue]);
  }
  return [...groups.values()].map((queues) => ({ branch: queues[0]!.branch, queues }));
}

async function QueuePage({ queue, locale }: { queue: PublicQueue; locale: Locale }) {
  const t = await getTranslations('join');
  const { business, blocked, openingHours } = queue;
  const notice = blocked
    ? { title: t(blocked), text: t(`${blocked}Text`) }
    : !queue.canJoin && { title: t('scanTitle'), text: t('scanText') };

  return (
    <PublicShell business={business}>
      <h1 className="text-3xl font-semibold">{localize(queue.name, locale)}</h1>
      {queue.branch && (
        <p>{[queue.branch.name, queue.branch.address].filter(Boolean).join(' · ')}</p>
      )}
      <p className="text-muted mt-1 mb-6">
        {t('waiting', { count: queue.waiting })}
        {queue.waiting > 0 && (
          <>
            {' · '}
            <WaitTime minutes={queue.waitMinutes} />
          </>
        )}
      </p>
      {notice ? (
        <>
          <div className="border-border bg-surface rounded-xl border p-5">
            <h2 className="text-xl font-semibold">{notice.title}</h2>
            <p className="text-muted mt-2">{notice.text}</p>
            {/* A full page load: always the current state */}
            {blocked && blocked !== 'DAY_FULL' && (
              <a
                href={`/${locale}/q/${business.slug}/${queue.id}`}
                className={buttonVariants({ variant: 'outline', className: 'mt-5' })}
              >
                {t('tryAgain')}
              </a>
            )}
          </div>
          {openingHours && (
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold">{t('hours')}</h2>
              <OpeningHours hours={openingHours} />
            </section>
          )}
        </>
      ) : (
        <>
          {queue.checkInMin !== null && (
            <div className="border-primary bg-surface mb-6 rounded-lg border-s-4 px-4 py-3">
              <h2 className="font-semibold">{t('remoteTitle')}</h2>
              <p className="mt-1">{t('remoteText', { count: queue.checkInMin })}</p>
            </div>
          )}
          <JoinForm queue={queue} />
        </>
      )}
    </PublicShell>
  );
}
