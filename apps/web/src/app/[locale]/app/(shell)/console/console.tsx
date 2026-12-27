'use client';

import { type LiveQueue, localize, type QueueSettings, type QueueSetup } from '@dowr/shared';
import { UserPlus, WifiOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, controlClass, useErrorText } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';
import { useLive } from '@/lib/use-live';
import { useStored } from '@/lib/use-stored';
import { CounterCard } from './counter-card';
import { TicketList } from './ticket-list';
import { WalkInForm } from './walk-in-form';

export function Console() {
  const t = useTranslations('console');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const locale = useLocale();
  const { current } = useSession();
  const businessId = current?.business.id;
  const { data, error } = useApi<QueueSetup>(`/businesses/${businessId}/queues`);
  const [stored, choose] = useStored('dowr.queue');

  if (error) return <Alert kind="error">{errorText(error)}</Alert>;
  if (!data) return <p className="text-muted">{common('loading')}</p>;
  const queue = data.queues.find(({ id }) => id === stored) ?? data.queues[0];
  if (!queue) {
    return (
      <>
        <PageTitle>{t('title')}</PageTitle>
        <p className="mb-5">{t('noQueue')}</p>
        {current?.role !== 'STAFF' && (
          <Link href="/queues" className={buttonVariants()}>
            {t('createQueue')}
          </Link>
        )}
      </>
    );
  }
  return (
    <>
      <h1 className="sr-only">{t('title')}</h1>
      {data.queues.length > 1 && (
        <select
          aria-label={t('queue')}
          value={queue.id}
          onChange={(event) => choose(event.target.value)}
          className={cn(controlClass, 'mb-3')}
        >
          {data.queues.map(({ id, name }) => (
            <option key={id} value={id}>
              {localize(name, locale)}
            </option>
          ))}
        </select>
      )}
      <QueueConsole key={queue.id} queue={queue} setup={data} />
    </>
  );
}

const apply = (_: LiveQueue | undefined, __: string, state: unknown) => state as LiveQueue;

function QueueConsole({ queue, setup }: { queue: QueueSettings; setup: QueueSetup }) {
  const { counters } = setup;
  const t = useTranslations('console');
  const common = useTranslations('common');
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
    return <p className="text-muted">{common('loading')}</p>;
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
      {!online && (
        <p role="status" className="text-muted flex items-center gap-2 text-sm">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          {t('reconnecting')}
        </p>
      )}
      <StateSwitch
        state={data.state}
        busy={busy}
        onChange={(to) => run(`/queues/${queue.id}/${to}`)}
      />
      {problem !== null && <Alert kind="error">{errorText(problem)}</Alert>}
      {ticketLimit !== null && ticketsToday >= ticketLimit * 0.8 && (
        <div className="border-accent bg-accent/15 rounded-lg border px-4 py-3">
          <UpgradeNote className="text-foreground">
            {t(ticketsToday >= ticketLimit ? 'limitReached' : 'limitNear', {
              count: ticketsToday,
              limit: ticketLimit,
            })}
          </UpgradeNote>
        </div>
      )}

      {counter ? (
        <CounterCard
          queueId={queue.id}
          counter={counter}
          counters={data.counters}
          next={data.waiting.find(
            ({ preferredCounterId }) => !preferredCounterId || preferredCounterId === counter.id,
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
      <p className="text-muted text-sm">{t('servedToday', { count: data.servedToday })}</p>
    </div>
  );
}

const STATES = [
  { state: 'OPEN', action: 'open' },
  { state: 'PAUSED', action: 'pause' },
  { state: 'CLOSED', action: 'close' },
] as const;

function StateSwitch({
  state,
  busy,
  onChange,
}: {
  state: LiveQueue['state'];
  busy: boolean;
  onChange: (action: string) => void;
}) {
  const t = useTranslations('console');
  return (
    <div
      role="group"
      aria-label={t('state')}
      className="border-border bg-surface grid grid-cols-3 rounded-lg border p-1"
    >
      {STATES.map((item) => (
        <button
          key={item.state}
          type="button"
          aria-pressed={state === item.state}
          disabled={busy || state === item.state}
          onClick={() => onChange(item.action)}
          className={cn(
            'min-h-11 rounded-md font-medium',
            state !== item.state && 'text-muted',
            state === item.state && item.state === 'OPEN' && 'bg-primary text-white',
            state === item.state && item.state === 'PAUSED' && 'bg-accent',
            state === item.state && item.state === 'CLOSED' && 'bg-foreground text-white',
          )}
        >
          {t(item.state)}
        </button>
      ))}
    </div>
  );
}
