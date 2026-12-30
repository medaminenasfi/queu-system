'use client';

import { localize, type TicketDetails, type TicketView } from '@dowr/shared';
import { CircleCheck, MessageSquareText, Volume2, VolumeX, WifiOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Line } from '@/components/line';
import { PublicBand, PublicBody } from '@/components/public-shell';
import { Button } from '@/components/ui/button';
import { Alert, Notice } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Plate } from '@/components/ui/plate';
import { Panel } from '@/components/ui/section';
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

  const notices = (!online || error !== null) && (
    <div className="mb-5 space-y-3">
      {!online && (
        <p
          role="status"
          className="bg-surface text-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold"
        >
          <WifiOff aria-hidden className="size-4 shrink-0" />
          {t('reconnecting')}
        </p>
      )}
      {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
    </div>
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
      <TicketBand code={code} notices={notices}>
        <h1 className="text-title">{t(status)}</h1>
        <p className="mt-1.5 text-lg text-white/90">{t(`${status}Text`)}</p>
      </TicketBand>
      {status === 'SERVED' && details.thanks && (
        <PublicBody>
          <Thanks token={token} thanks={details.thanks} />
        </PublicBody>
      )}
    </>
  );
}

/** As large as the phone allows, whatever the length of the number. `margins`: left plus right. */
const codeSize = (code: string, max: string, margins: string) => ({
  // The plate is 0.9em wider than the text, and a character is about 0.56em wide
  fontSize: `min(${max}, calc((100vw - ${margins}) / ${0.9 + 0.56 * code.length}))`,
});

/** The number on its plate, readable at arm's length: people also show it at the desk. */
function TicketBand({
  code,
  notices,
  children,
}: {
  code: string;
  notices: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations('ticket');
  return (
    <PublicBand className="text-center">
      {notices}
      <p className="text-lg font-semibold">{t('yourNumber')}</p>
      <Plate className="mt-3 mb-6" style={codeSize(code, '8.5rem', '2.5rem')}>
        <bdi>{code}</bdi>
      </Plate>
      {children}
    </PublicBand>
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
      <TicketBand code={ticket.code} notices={notices}>
        <div aria-live="polite">
          <h1 className="text-title">{t('ahead', { count: ticket.ahead })}</h1>
          <Line ahead={ticket.ahead} code={ticket.code} className="my-4 justify-center" />
          <p className="text-lg">
            {t('wait')}{' '}
            <span className="font-semibold">
              <WaitTime minutes={ticket.waitMinutes} />
            </span>
          </p>
        </div>
        <p className="mt-1 text-white/90">
          {localize(details.queueName, locale)} · {localize(details.service, locale)}
        </p>
      </TicketBand>

      <PublicBody>
        <div className="space-y-4">
          {ticket.needsCheckIn && (
            <Notice tone="warning">
              <p className="font-semibold">
                {t(
                  ticket.waitMinutes <= LEAVE_MINUTES || ticket.ahead <= 2 ? 'leaveNow' : 'notHere',
                )}
              </p>
              <p>{t('notHereText')}</p>
            </Notice>
          )}
          {waitingMessage && (
            <Notice tone="info">
              <p className="whitespace-pre-line">{localize(waitingMessage, locale)}</p>
            </Notice>
          )}
          <Panel className="space-y-4">
            <PushButton token={token} pushKey={details.pushKey} />
            {details.messages && (
              <p className="flex items-start gap-3">
                <MessageSquareText aria-hidden className="text-muted mt-0.5 size-5 shrink-0" />
                {push(details.messages === 'WHATSAPP' ? 'whatsapp' : 'sms')}
              </p>
            )}
            <SoundButton />
          </Panel>
        </div>

        <div className="mt-auto pt-8">
          {asking ? (
            <Panel className="animate-rise">
              <p className="mb-4 text-lg font-semibold">
                {t(asking === 'delay' ? 'delayText' : 'leaveText')}
              </p>
              <div className="flex flex-col gap-2">
                <Button
                  variant={asking === 'delay' ? 'primary' : 'destructive'}
                  loading={busy}
                  onClick={() => act(asking).then(() => setAsking(null))}
                >
                  {t(asking === 'delay' ? 'delayConfirm' : 'leaveConfirm')}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setAsking(null)}>
                  {t('keep')}
                </Button>
              </div>
            </Panel>
          ) : (
            <div className="flex flex-col gap-2">
              {details.canDelay && (
                <Button variant="outline" onClick={() => setAsking('delay')}>
                  {t('delay')}
                </Button>
              )}
              {/* Quiet on purpose: one tap away from losing one's place */}
              <Button
                variant="ghost"
                className="text-danger hover:bg-danger-soft hover:text-danger"
                onClick={() => setAsking('cancel')}
              >
                {t('leave')}
              </Button>
            </div>
          )}
        </div>
      </PublicBody>
    </>
  );
}

function SoundButton() {
  const t = useTranslations('ticket');
  const [on, setOn] = useState(false);
  useEffect(() => setOn(isSoundOn()), []);

  if (on) {
    return (
      <p className="flex items-start gap-3 font-semibold">
        <Volume2 aria-hidden className="text-success mt-0.5 size-5 shrink-0" />
        {t('soundOn')}
      </p>
    );
  }
  return (
    <Button
      variant="secondary"
      className="w-full"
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
      className="bg-accent text-accent-foreground fixed inset-0 z-20 flex flex-col overflow-y-auto p-3 text-center [--focus:var(--accent-foreground)]"
    >
      <div className="border-accent-foreground flex flex-1 flex-col rounded-2xl border-[3px] px-4 py-8">
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6">
          {notices}
          <h1 className="text-display">{t('calledTitle')}</h1>
          <Plate
            tone="called"
            className={comingAt ? undefined : 'animate-called'}
            style={codeSize(code, '11rem', '4rem')}
          >
            <bdi>{code}</bdi>
          </Plate>
          {counter && <p className="text-title font-semibold">{t('goTo', { counter })}</p>}
          {needsCheckIn && (
            <p className="text-xl font-semibold">{t('scanSoon', { count: details.checkInMin })}</p>
          )}
        </div>
        <div className="mx-auto w-full max-w-md pt-6">
          {comingAt ? (
            <p
              role="status"
              className="flex items-center justify-center gap-2 py-4 text-lg font-semibold"
            >
              <CircleCheck aria-hidden className="size-5 shrink-0" />
              {t('comingSent')}
            </p>
          ) : (
            <Button
              size="xl"
              loading={busy}
              onClick={onComing}
              className="bg-foreground hover:bg-foreground/90 active:bg-foreground text-white"
            >
              {t('coming')}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
