'use client';

import { type LiveQueue, localize, type QueueSetup, type StaffTicket } from '@dowr/shared';
import { BellRing, Timer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/feedback';
import { Plate } from '@/components/ui/plate';
import { cn } from '@/lib/cn';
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
  const isCalled = current?.status === 'CALLED';
  const callNext = (
    <Button
      size="xl"
      disabled={busy || !next}
      onClick={() => run(`/queues/${queueId}/call-next`, { counterId: counter.id })}
    >
      {next ? t('callNext', { code: next.code }) : t('nobody')}
    </Button>
  );

  return (
    <section className="border-border bg-surface rounded-xl border p-5">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-muted font-sans font-semibold">{t('nowServing')}</h2>
        {counters.length > 1 ? (
          <select
            aria-label={t('counter')}
            value={counter.id}
            onChange={(event) => onChoose(event.target.value)}
            className="control w-auto max-w-44 font-semibold"
          >
            {counters.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        ) : (
          <p className="font-semibold">{counter.label}</p>
        )}
      </div>

      {current ? (
        <div className="my-5" aria-live="polite">
          <div className="flex items-center gap-4">
            {/* Marigold until they arrive, like on their phone and on the TV */}
            <Plate
              tone={isCalled ? 'called' : 'brand'}
              className={cn(
                'transition-colors duration-300',
                current.code.length > 3 ? 'text-5xl' : 'text-6xl',
              )}
            >
              <bdi>{current.code}</bdi>
            </Plate>
            <div className="min-w-0 flex-1">
              <p className="text-xl leading-snug font-semibold">
                {current.customerName ?? t('noName')}
              </p>
              <p className="text-muted">{localize(current.service, locale)}</p>
            </div>
          </div>
          {(current.needsCheckIn || current.answer || current.note) && (
            <div className="border-border-subtle mt-4 space-y-1 border-t pt-3">
              {current.needsCheckIn && <p className="font-semibold">{t('notHere')}</p>}
              {current.answer && <p>{current.answer}</p>}
              {current.note && <p className="text-secondary italic">{current.note}</p>}
            </div>
          )}
          {isCalled && current.noShowAt && (
            <p className="mt-4 flex items-center gap-2 font-semibold">
              <Timer aria-hidden className="text-muted size-5 shrink-0" />
              <span>
                {current.comingAt && `${t('coming')} · `}
                {t('noShowIn')} <Countdown until={Date.parse(current.noShowAt) - clockOffset} />
              </span>
            </p>
          )}
        </div>
      ) : counter.needsAttention ? (
        <Notice tone="warning" className="my-5">
          {t('attention')}
        </Notice>
      ) : (
        <p className="text-secondary my-8 text-lg">{t('free')}</p>
      )}

      {/* Someone who was called must be settled before the next call */}
      {isCalled ? (
        <div className="space-y-2">
          <Button size="xl" disabled={busy} onClick={() => act('arrived')}>
            {t('arrived')}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="min-h-12 px-2"
              disabled={busy}
              onClick={() => act('recall')}
            >
              <BellRing aria-hidden className="size-5" />
              {t('ringAgain')}
            </Button>
            <Button
              variant="danger"
              className="min-h-12 px-2"
              disabled={busy}
              onClick={() => act('no-show')}
            >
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
              className="min-h-12 w-full"
              disabled={busy}
              onClick={() => act('served')}
            >
              {t('finish')}
            </Button>
          )}
        </div>
      )}
      {current && setup && (
        <div className="border-border-subtle mt-4 border-t pt-1">
          <TransferForm key={current.id} ticketId={current.id} setup={setup} run={run} />
        </div>
      )}
      {isCalled && waiting > 0 && (
        <p className="text-muted mt-2 text-sm lg:hidden">{t('waiting', { count: waiting })}</p>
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
