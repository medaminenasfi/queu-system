'use client';

import { localize, type TicketDetails, type TicketView } from '@dowr/shared';
import { Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, useErrorText } from '@/components/ui/form';
import { WaitTime } from '@/components/wait-time';
import { api } from '@/lib/api';
import { chime, isSoundOn, unlockSound, vibrate } from '@/lib/chime';
import { useLive } from '@/lib/use-live';
import { PushButton } from './push-button';
import { Thanks } from './thanks';

const RING_EVERY_MS = 3_000;
const RINGS = 20;
/** People who joined online see "Leave now" when the wait gets this short, in minutes. */
const LEAVE_MINUTES = 20;

type Action = 'coming' | 'delay' | 'cancel';
const apply = (current: TicketDetails | undefined, _event: string, ticket: unknown) =>
  current && { ...current, ticket: ticket as TicketView };

export function TicketScreen({ token, initial }: { token: string; initial: TicketDetails }) {
  const t = useTranslations('ticket');
  const errorText = useErrorText();
  const path = `/public/ticket/${token}`;
  const { data, online, refresh } = useLive<TicketDetails>({
    path,
    room: `ticket:${token}`,
    initial,
    url: initial.realtimeUrl,
    apply,
    onEvent: (event) => {
      if (event !== 'ticket:almost') return;
      chime();
      vibrate();
    },
  });
  const details = data ?? initial;
  const { ticket } = details;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const act = async (action: Action) => {
    setBusy(true);
    setError(null);
    try {
      await api(`${path}/${action}`, { method: 'POST' });
    } catch (problem) {
      setError(problem);
    }
    await refresh();
    setBusy(false);
  };

  const { status, code, ahead, needsCheckIn } = ticket;
  // Opened after a scan at the door: that is the check-in. Refused, silently, without a scan
  useEffect(() => {
    if (!needsCheckIn) return;
    api(`${path}/check-in`, { method: 'POST' }).then(refresh, () => {});
  }, [needsCheckIn, path, refresh]);

  // Sent to another service: the names on the page change too. Tries again after every live update,
  // because one that arrives during the request wins over its answer
  const isOutdated = ticket.serviceId !== details.serviceId;
  useEffect(() => {
    if (isOutdated) void refresh();
  }, [isOutdated, ticket, refresh]);

  useEffect(() => {
    const title = document.title;
    if (status === 'WAITING') document.title = t('tabWaiting', { count: ahead, code });
    if (status === 'CALLED') document.title = t('tabCalled', { code });
    return () => {
      document.title = title;
    };
  }, [status, ahead, code, t]);

  const notices = (
    <>
      {!online && (
        <p role="status" className="text-muted mb-4 flex items-center gap-2 text-sm">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          {t('reconnecting')}
        </p>
      )}
      {error !== null && (
        <div className="mb-4">
          <Alert kind="error">{errorText(error)}</Alert>
        </div>
      )}
    </>
  );

  if (status === 'CALLED') {
    return (
      <Called details={details} busy={busy} onComing={() => act('coming')} notices={notices} />
    );
  }
  if (status === 'WAITING') {
    return <Waiting token={token} details={details} busy={busy} act={act} notices={notices} />;
  }
  return (
    <>
      {notices}
      <TicketCard code={code}>
        <h1 className="text-2xl font-semibold">{t(status)}</h1>
        <p className="text-muted mt-1">{t(`${status}Text`)}</p>
      </TicketCard>
      {status === 'SERVED' && details.thanks && <Thanks token={token} thanks={details.thanks} />}
    </>
  );
}

/** Looks like the paper ticket people know: number on top, tear line, details below. */
function TicketCard({ code, children }: { code: string; children: React.ReactNode }) {
  const t = useTranslations('ticket');
  return (
    <div className="ticket-card bg-surface rounded-2xl text-center">
      <div className="px-6 pt-7 pb-5">
        <p className="text-muted">{t('yourNumber')}</p>
        <p className="text-primary text-8xl leading-none font-bold tabular-nums">
          <bdi>{code}</bdi>
        </p>
      </div>
      <div className="px-6 pt-6 pb-7">{children}</div>
    </div>
  );
}

function Waiting({
  token,
  details,
  busy,
  act,
  notices,
}: {
  token: string;
  details: TicketDetails;
  busy: boolean;
  act: (action: Action) => Promise<void>;
  notices: React.ReactNode;
}) {
  const t = useTranslations('ticket');
  const locale = useLocale();
  const push = useTranslations('push');
  const { ticket, waitingMessage } = details;
  const [asking, setAsking] = useState<'delay' | 'cancel' | null>(null);

  return (
    <>
      {notices}
      <TicketCard code={ticket.code}>
        <div aria-live="polite">
          <h1 className="text-2xl font-semibold">{t('ahead', { count: ticket.ahead })}</h1>
          <Line ahead={ticket.ahead} />
          <p className="text-muted">
            {t('wait')}{' '}
            <span className="text-foreground font-medium">
              <WaitTime minutes={ticket.waitMinutes} />
            </span>
          </p>
        </div>
        <p className="text-muted mt-3 text-sm">
          {localize(details.queueName, locale)} · {localize(details.service, locale)}
        </p>
      </TicketCard>

      {ticket.needsCheckIn && (
        <div className="border-accent bg-accent/15 mt-5 rounded-lg border-s-4 px-4 py-3">
          <p className="font-semibold">
            {t(ticket.waitMinutes <= LEAVE_MINUTES || ticket.ahead <= 2 ? 'leaveNow' : 'notHere')}
          </p>
          <p>{t('notHereText')}</p>
        </div>
      )}
      <div className="mt-5 space-y-3">
        <PushButton token={token} pushKey={details.pushKey} />
        {details.messages && (
          <p className="font-medium">
            {push(details.messages === 'WHATSAPP' ? 'whatsapp' : 'sms')}
          </p>
        )}
        <SoundButton />
      </div>
      {waitingMessage && (
        <p className="border-primary bg-surface mt-5 rounded-lg border-s-4 px-4 py-3 whitespace-pre-line">
          {localize(waitingMessage, locale)}
        </p>
      )}

      <div className="mt-auto pt-8">
        {asking ? (
          <div className="border-border bg-surface rounded-xl border p-4">
            <p className="mb-4 font-medium">{t(asking === 'delay' ? 'delayText' : 'leaveText')}</p>
            <div className="flex flex-col gap-2">
              <Button
                variant={asking === 'delay' ? 'primary' : 'danger'}
                disabled={busy}
                onClick={() => act(asking).then(() => setAsking(null))}
              >
                {t(asking === 'delay' ? 'delayConfirm' : 'leaveConfirm')}
              </Button>
              <Button variant="outline" disabled={busy} onClick={() => setAsking(null)}>
                {t('keep')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {details.canDelay && (
              <Button variant="outline" onClick={() => setAsking('delay')}>
                {t('delay')}
              </Button>
            )}
            <Button variant="danger" onClick={() => setAsking('cancel')}>
              {t('leave')}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

/** The people ahead, then you. */
function Line({ ahead }: { ahead: number }) {
  const shown = Math.min(ahead, 9);
  return (
    <div aria-hidden className="my-4 flex items-center justify-center gap-2">
      {ahead > shown && <span className="text-muted text-sm">+{ahead - shown}</span>}
      {Array.from({ length: shown }, (_, index) => (
        <span key={index} className="bg-border size-3 rounded-full" />
      ))}
      <span className="bg-accent size-5 rounded-full" />
    </div>
  );
}

function SoundButton() {
  const t = useTranslations('ticket');
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isSoundOn()), []);

  if (on) {
    return (
      <p className="text-primary flex items-center gap-2 font-medium">
        <Volume2 aria-hidden className="size-5" />
        {t('soundOn')}
      </p>
    );
  }
  return (
    <Button
      variant="outline"
      onClick={() =>
        void unlockSound().then((ready) => {
          setOn(ready);
          chime();
        })
      }
    >
      <VolumeX aria-hidden className="size-5" />
      {t('turnSoundOn')}
    </Button>
  );
}

function Called({
  details,
  busy,
  onComing,
  notices,
}: {
  details: TicketDetails;
  busy: boolean;
  onComing: () => void;
  notices: React.ReactNode;
}) {
  const t = useTranslations('ticket');
  const { calledAt, comingAt, code, counter, needsCheckIn } = details.ticket;

  // Rings until the customer answers. Being called again rings again.
  useEffect(() => {
    if (comingAt) return;
    let left = RINGS;
    const ring = () => {
      chime();
      vibrate();
      if (--left === 0) clearInterval(timer);
    };
    const timer = setInterval(ring, RING_EVERY_MS);
    ring();
    return () => clearInterval(timer);
  }, [calledAt, comingAt]);

  return (
    <section
      role="alert"
      className="bg-accent text-foreground fixed inset-0 z-20 flex flex-col overflow-y-auto px-6 py-10 text-center"
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5">
        {notices}
        <h1 className="text-4xl font-bold">{t('calledTitle')}</h1>
        <p className="text-9xl leading-none font-bold tabular-nums">
          <bdi>{code}</bdi>
        </p>
        {counter && <p className="text-2xl font-semibold">{t('goTo', { counter })}</p>}
        {needsCheckIn && (
          <p className="text-xl font-semibold">{t('scanSoon', { count: details.checkInMin })}</p>
        )}
      </div>
      <div className="mx-auto w-full max-w-md">
        {comingAt ? (
          <p role="status" className="py-4 text-lg font-medium">
            {t('comingSent')}
          </p>
        ) : (
          <Button
            disabled={busy}
            onClick={onComing}
            className="bg-foreground hover:bg-foreground/90 min-h-16 w-full text-xl text-white"
          >
            {t('coming')}
          </Button>
        )}
      </div>
    </section>
  );
}
