'use client';

import { type LiveQueue, localize, type QueueSetup, type StaffTicket } from '@dowr/shared';
import { BellRing } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TransferForm } from './transfer-form';

export type Run = (path: string, body?: object, method?: 'POST' | 'PATCH') => Promise<void>;
type Counter = LiveQueue['counters'][number];

/** What one member of staff needs: who is here, and one big button for what comes next. */
export function CounterCard({
  queueId,
  counter,
  counters,
  next,
  waiting,
  clockOffset,
  setup,
  busy,
  run,
  onChoose,
}: {
  queueId: string;
  counter: Counter;
  counters: Counter[];
  next: StaffTicket | undefined;
  waiting: number;
  clockOffset: number;
  /** Null: the plan doesn't include transfers. */
  setup: QueueSetup | null;
  busy: boolean;
  run: Run;
  onChoose: (counterId: string) => void;
}) {
  const t = useTranslations('console');
  const locale = useLocale();
  const { current } = counter;
  const act = (action: string) =>
    run(`/tickets/${current!.id}/${action}`, action === 'recall' ? { counterId: counter.id } : {});
  const big = 'min-h-16 w-full text-lg';
  const callNext = (
    <Button
      className={big}
      disabled={busy || !next}
      onClick={() => run(`/queues/${queueId}/call-next`, { counterId: counter.id })}
    >
      {next ? t('callNext', { code: next.code }) : t('nobody')}
    </Button>
  );

  return (
    <section className="border-border bg-surface rounded-xl border p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-muted">{t('nowServing')}</h2>
        {counters.length > 1 ? (
          <select
            aria-label={t('counter')}
            value={counter.id}
            onChange={(event) => onChoose(event.target.value)}
            className="border-border bg-surface h-11 max-w-44 rounded-lg border px-3"
          >
            {counters.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <p>{counter.label}</p>
        )}
      </div>

      {current ? (
        <div className="my-4" aria-live="polite">
          <p className="text-primary text-7xl leading-none font-bold tabular-nums">
            <bdi>{current.code}</bdi>
          </p>
          <p className="mt-2 text-lg font-medium">{current.customerName ?? t('noName')}</p>
          <p className="text-muted">{localize(current.service, locale)}</p>
          {current.needsCheckIn && <p className="mt-1 font-medium">{t('notHere')}</p>}
          {current.answer && <p className="mt-1">{current.answer}</p>}
          {current.note && <p className="mt-1 italic">{current.note}</p>}
          {current.status === 'CALLED' && current.noShowAt && (
            <p className="mt-3 font-medium">
              {current.comingAt && `${t('coming')} · `}
              {t('noShowIn')} <Countdown until={Date.parse(current.noShowAt) - clockOffset} />
            </p>
          )}
        </div>
      ) : (
        <p className="my-6 text-lg">{t(counter.needsAttention ? 'attention' : 'free')}</p>
      )}

      {/* Someone who was called must be settled before the next call */}
      {current?.status === 'CALLED' ? (
        <div className="space-y-2">
          <Button className={big} disabled={busy} onClick={() => act('arrived')}>
            {t('arrived')}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="px-2"
              disabled={busy}
              onClick={() => act('recall')}
            >
              <BellRing aria-hidden className="size-5" />
              {t('ringAgain')}
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => act('no-show')}>
              {t('noShow')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {callNext}
          {current && (
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => act('served')}
            >
              {t('finish')}
            </Button>
          )}
        </div>
      )}
      {current && setup && (
        <TransferForm key={current.id} ticketId={current.id} setup={setup} run={run} />
      )}
      {current?.status === 'CALLED' && waiting > 0 && (
        <p className="text-muted mt-3 text-sm">{t('waiting', { count: waiting })}</p>
      )}
    </section>
  );
}

function Countdown({ until }: { until: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((until - now) / 1000));
  return (
    <bdi className="tabular-nums" dir="ltr">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </bdi>
  );
}
