'use client';

import { type LiveQueue, localize, type QueueSettings, type QueueSetup } from '@dowr/shared';
import { CircleCheck, ListOrdered, UserPlus, WifiOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useMemo, useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, EmptyState, Loading, Notice } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { PageHeader, Panel } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useLive } from '@/lib/use-live';
import { useStored } from '@/lib/use-stored';
import { CounterCard } from './counter-card';
import { QUEUE_CHOICE } from './queue-choice';
import { TicketList } from './ticket-list';
import { WalkInForm } from './walk-in-form';

export function Console() {
  const t = useTranslations('console');
  const errorText = useErrorText();
  const locale = useLocale();
  const { current } = useSession();
  const businessId = current?.business.id;
  const { data, error } = useApi<QueueSetup>(`/businesses/${businessId}/queues`);
  const [stored, choose] = useStored(QUEUE_CHOICE);

  if (error) return <Alert kind="error">{errorText(error)}</Alert>;
  if (!data) return <Loading />;
  const queue = data.queues.find(({ id }) => id === stored) ?? data.queues[0];
  if (!queue) {
    return (
      <>
        <PageHeader title={t('title')} />
        <Panel>
          <EmptyState icon={ListOrdered} title={t('noQueue')}>
            {current?.role !== 'STAFF' && (
              <Link href="/queues" className={buttonVariants()}>
                {t('createQueue')}
              </Link>
            )}
          </EmptyState>
        </Panel>
      </>
    );
  }
  return (
    <>
      <h1 className="sr-only">{t('title')}</h1>
      <QueueConsole
        key={queue.id}
        queue={queue}
        setup={data}
        name={
          data.queues.length > 1 ? (
            <select
              aria-label={t('queue')}
              value={queue.id}
              onChange={(event) => choose(event.target.value)}
              className="control text-lg font-semibold sm:max-w-xs"
            >
              {data.queues.map(({ id, name }) => (
                <option key={id} value={id}>
                  {localize(name, locale)}
                </option>
              ))}
            </select>
          ) : (
            <h2 className="text-title min-w-0">{localize(queue.name, locale)}</h2>
          )
        }
      />
    </>
  );
}

const apply = (_: LiveQueue | undefined, __: string, state: unknown) => state as LiveQueue;

function QueueConsole({
  queue,
  setup,
  name,
}: {
  queue: QueueSettings;
  setup: QueueSetup;
  /** The name of the queue, or a list to change it. */
  name: ReactNode;
}) {
  const { counters } = setup;
  const t = useTranslations('console');
  const errorText = useErrorText();
  const { data, error, online, refresh } = useLive<LiveQueue>({
    path: `/queues/${queue.id}/live`,
    room: `queue:${queue.id}`,
    apply,
  });
  const [stored, chooseCounter] = useStored(`dowr.counter.${queue.id}`);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<unknown>(null);
  const [adding, setAdding] = useState(false);
  // A tablet's clock is often wrong: count with the server's
  const now = data?.now;
  const clockOffset = useMemo(() => (now ? Date.parse(now) - Date.now() : 0), [now]);

  if (!data) {
    if (error) return <Alert kind="error">{errorText(error)}</Alert>;
    return <Loading shape="panel" />;
  }

  /** Every button: one action at a time, then the true state from the server. */
  const run = async (path: string, body?: object, method: 'POST' | 'PATCH' = 'POST') => {
    setBusy(true);
    setProblem(null);
    try {
      await api(path, { method, body });
    } catch (failure) {
      setProblem(failure);
    }
    await refresh();
    setBusy(false);
  };

  const counter = data.counters.find(({ id }) => id === stored) ?? data.counters[0];
  const { ticketLimit, ticketsToday } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {name}
        <Segmented
          label={t('state')}
          value={data.state}
          disabled={busy}
          onChange={(state) => run(`/queues/${queue.id}/${ACTIONS[state]}`)}
          segments={STATES.map((item) => ({ ...item, label: t(item.value) }))}
          className="sm:w-88"
        />
      </div>
      {!online && (
        <Notice tone="warning" role="status">
          <span className="flex items-center gap-2 font-semibold">
            <WifiOff aria-hidden className="size-4 shrink-0" />
            {t('reconnecting')}
          </span>
        </Notice>
      )}
      {problem !== null && <Alert kind="error">{errorText(problem)}</Alert>}
      {ticketLimit !== null && ticketsToday >= ticketLimit * 0.8 && (
        <Notice tone="warning">
          <UpgradeNote className="text-inherit">
            {t(ticketsToday >= ticketLimit ? 'limitReached' : 'limitNear', {
              count: ticketsToday,
              limit: ticketLimit,
            })}
          </UpgradeNote>
        </Notice>
      )}

      {/* Wide screens: the person here on one side, the line on the other, both always in view */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] xl:gap-8">
        <div className="space-y-4 lg:sticky lg:top-8">
          {counter ? (
            <CounterCard
              queueId={queue.id}
              counter={counter}
              counters={data.counters}
              next={data.waiting.find(
                ({ preferredCounterId }) =>
                  !preferredCounterId || preferredCounterId === counter.id,
              )}
              waiting={data.waiting.length}
              clockOffset={clockOffset}
              setup={data.canTransfer ? setup : null}
              busy={busy}
              run={run}
              onChoose={chooseCounter}
            />
          ) : (
            <Alert kind="error">{t('noCounter')}</Alert>
          )}

          {adding ? (
            <WalkInForm
              queue={queue}
              counters={counters}
              onAdded={refresh}
              onClose={() => setAdding(false)}
            />
          ) : (
            <Button
              variant="outline"
              className="w-full"
              disabled={data.state === 'CLOSED'}
              onClick={() => setAdding(true)}
            >
              <UserPlus aria-hidden className="size-5" />
              {t('add')}
            </Button>
          )}
        </div>

        <div className="min-w-0 space-y-8">
          <TicketList
            title={t('waiting', { count: data.waiting.length })}
            empty={t('nobody')}
            tickets={data.waiting}
            setup={setup}
            canTransfer={data.canTransfer}
            canWriteNotes={data.canWriteNotes}
            canReorder={data.canReorder}
            busy={busy}
            run={run}
          />
          {data.noShows.length > 0 && (
            <TicketList
              title={t('noShows')}
              tickets={data.noShows}
              setup={setup}
              canWriteNotes={data.canWriteNotes}
              busy={busy}
              run={run}
              recallTo={counter?.id}
            />
          )}
          <p className="text-muted flex items-center gap-2">
            <CircleCheck aria-hidden className="text-success size-5 shrink-0" />
            {t('servedToday', { count: data.servedToday })}
          </p>
        </div>
      </div>
    </div>
  );
}

const ACTIONS = { OPEN: 'open', PAUSED: 'pause', CLOSED: 'close' } as const;
const STATES = [
  { value: 'OPEN', className: 'bg-success text-white' },
  { value: 'PAUSED', className: 'bg-accent text-accent-foreground' },
  { value: 'CLOSED', className: 'bg-foreground text-white' },
] as const;
