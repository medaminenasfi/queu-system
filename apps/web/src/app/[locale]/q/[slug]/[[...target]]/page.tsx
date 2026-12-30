import {
  type Locale,
  localize,
  type PublicBusiness,
  type PublicQueue,
  type PublicQueueSummary,
} from '@dowr/shared';
import { ChevronRight, ScanLine } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { OpeningHours } from '@/components/opening-hours';
import { PublicBand, PublicBody, PublicShell } from '@/components/public-shell';
import { buttonVariants } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Panel } from '@/components/ui/section';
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
  const branches = byBranch(queues);
  return (
    <PublicShell business={business}>
      <PublicBand>
        <h1 className="text-title">{t(queues.length === 0 ? 'noQueue' : 'chooseQueue')}</h1>
      </PublicBand>
      {queues.length > 0 && (
        <PublicBody>
          <div className="space-y-8">
            {branches.map(({ branch, queues }) => (
              <section key={branch?.id ?? ''}>
                {branch && (branches.length > 1 || branch.name !== business.name) && (
                  <h2 className="text-heading">{branch.name}</h2>
                )}
                {branch?.address && (
                  <p className="text-muted mt-0.5">
                    <bdi>{branch.address}</bdi>
                  </p>
                )}
                <ul className="mt-3 space-y-3">
                  {queues.map((queue) => (
                    <li key={queue.id}>
                      <Link
                        href={`/q/${slug}/${queue.id}`}
                        className="border-border bg-surface hover:border-primary flex min-h-18 items-center gap-4 rounded-xl border px-5 py-3 transition-colors"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg font-semibold">
                            {localize(queue.name, locale)}
                          </span>
                          <span className="text-muted block">
                            {queue.blocked
                              ? t(queue.blocked)
                              : t('waiting', { count: queue.waiting })}
                          </span>
                        </span>
                        <ChevronRight
                          aria-hidden
                          className="text-muted size-5 shrink-0 rtl:rotate-180"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </PublicBody>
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
  const ticket = await getTranslations('ticket');
  const { business, blocked, branch, openingHours } = queue;
  // The first branch often has the name of the business, which is already at the top
  const place = [branch?.name !== business.name && branch?.name, branch?.address]
    .filter(Boolean)
    .join(' · ');
  const notice = blocked
    ? { title: t(blocked), text: t(`${blocked}Text`) }
    : !queue.canJoin && { title: t('scanTitle'), text: t('scanText') };

  return (
    <PublicShell business={business}>
      <PublicBand>
        <h1 className="text-title">{localize(queue.name, locale)}</h1>
        {place && (
          <p className="mt-1 text-white/90">
            <bdi>{place}</bdi>
          </p>
        )}
        <div className="mt-5 border-t border-white/35 pt-4 text-lg">
          <p className="font-semibold">{t('waiting', { count: queue.waiting })}</p>
          {queue.waiting > 0 && (
            <p>
              {ticket('wait')}{' '}
              <span className="font-semibold">
                <WaitTime minutes={queue.waitMinutes} />
              </span>
            </p>
          )}
        </div>
      </PublicBand>
      <PublicBody>
        {notice ? (
          <>
            <Panel>
              {!blocked && <ScanLine aria-hidden className="text-primary mb-3 size-9" />}
              <h2 className="text-heading">{notice.title}</h2>
              <p className="text-secondary mt-2">{notice.text}</p>
              {/* A full page load: always the current state */}
              {blocked && blocked !== 'DAY_FULL' && (
                <a
                  href={`/${locale}/q/${business.slug}/${queue.id}`}
                  className={buttonVariants({ className: 'mt-5 w-full' })}
                >
                  {t('tryAgain')}
                </a>
              )}
            </Panel>
            {openingHours && (
              <section className="mt-8">
                <h2 className="text-heading mb-3">{t('hours')}</h2>
                <Panel>
                  <OpeningHours hours={openingHours} />
                </Panel>
              </section>
            )}
          </>
        ) : (
          <>
            {queue.checkInMin !== null && (
              <Notice tone="warning" className="mb-6">
                <h2 className="font-sans font-semibold">{t('remoteTitle')}</h2>
                <p className="mt-1">{t('remoteText', { count: queue.checkInMin })}</p>
              </Notice>
            )}
            <JoinForm queue={queue} />
          </>
        )}
      </PublicBody>
    </PublicShell>
  );
}
