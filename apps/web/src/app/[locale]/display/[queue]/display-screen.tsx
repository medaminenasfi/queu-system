'use client';

import { type DisplayDetails, type DisplayState, localize } from '@dowr/shared';
import { Volume2, WifiOff } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { useErrorText } from '@/components/ui/form';
import type { ApiError } from '@/lib/api';
import { brandStyle } from '@/lib/brand';
import { chime, isSoundOn, unlockSound } from '@/lib/chime';
import { cn } from '@/lib/cn';
import { announce, missingVoices } from '@/lib/speak';
import { useApi } from '@/lib/use-api';
import { useLive } from '@/lib/use-live';
import { DisplayMessage } from '../display-message';

const HIGHLIGHT_MS = 15_000;
const REFRESH_MS = 60_000;
const RETRY_MS = 10_000;
const SLIDE_MS = 12_000;
const NOTICE_MS = 10_000;
const CHIME_MS = 1_300;

const apply = (current: DisplayDetails | undefined, _event: string, display: unknown) =>
  current && { ...current, display: display as DisplayState };

export function DisplayScreen({ queueId }: { queueId: string }) {
  const common = useTranslations('common');
  const { data, error, reload } = useApi<DisplayDetails>(`/display/${queueId}`);
  const failed = error !== undefined;
  // Nobody stands next to a TV to press "try again"
  useEffect(() => {
    if (!failed) return;
    const timer = setInterval(reload, RETRY_MS);
    return () => clearInterval(timer);
  }, [failed, reload]);

  if (data) return <LiveDisplay queueId={queueId} initial={data} onReplaced={reload} />;
  if (error) return <Problem error={error} />;
  return <DisplayMessage>{common('loading')}</DisplayMessage>;
}

function Problem({ error }: { error: ApiError }) {
  const t = useTranslations('display');
  const errorText = useErrorText();
  if (error.status === 401) return <DisplayMessage>{t('openAgain')}</DisplayMessage>;
  if (error.status === 403) return <DisplayMessage>{t('upgrade')}</DisplayMessage>;
  return <DisplayMessage>{errorText(error)}</DisplayMessage>;
}

function LiveDisplay({
  queueId,
  initial,
  onReplaced,
}: {
  queueId: string;
  initial: DisplayDetails;
  onReplaced: () => void;
}) {
  const t = useTranslations('display');
  const locale = useLocale();
  const { data, error, online, refresh } = useLive<DisplayDetails>({
    path: `/display/${queueId}`,
    room: initial.room,
    initial,
    url: initial.realtimeUrl,
    apply,
  });
  // A TV stays on for weeks: also notice a changed plan, logo or link
  useEffect(() => {
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);
  const { display, room } = data ?? initial;
  useEffect(() => {
    if (room !== initial.room) onReplaced();
  }, [room, initial.room, onReplaced]);
  useWakeLock();
  const fresh = useFreshCalls(display);

  if (error && [401, 403].includes(error.status)) return <Problem error={error} />;

  const { counters, next, state, business, slides } = display;
  const columns =
    counters.length === 4 ? 2 : Math.min(Math.max(counters.length, 1), counters.length > 9 ? 4 : 3);
  const rows = Math.max(1, Math.ceil(counters.length / columns));
  const longest = Math.max(2, ...counters.map(({ code }) => code?.length ?? 0));
  // As large as the screen allows, whatever the number of counters. Pictures take a share of it.
  // An upright screen swaps rows and columns
  const share = slides.length > 0 ? 0.55 : 1;
  const sizes = {
    '--columns': columns,
    '--rows': rows,
    '--code': `min(${36 / rows}vh, ${(110 * share) / columns / longest}vw)`,
    '--label': `min(${9 / rows + 1}vh, ${(9 * share) / columns + 1}vw)`,
    '--code-upright': `min(${(36 * share) / columns}vh, ${110 / rows / longest}vw)`,
    '--label-upright': `min(${(9 * share) / columns + 1}vh, ${9 / rows + 1}vw)`,
  } as CSSProperties;

  return (
    <main
      data-brand
      data-inverse
      style={brandStyle(business)}
      className="bg-board flex h-dvh flex-col gap-[2vh] overflow-hidden p-[2.5vh] text-white"
    >
      <header className="flex items-center justify-between gap-6 text-[min(4vh,5vw)]">
        <div className="flex min-w-0 items-center gap-4">
          {business.logoUrl && (
            <img
              src={business.logoUrl}
              alt=""
              className="max-h-[7vh] rounded-md bg-white p-[0.5vh]"
            />
          )}
          <p className="truncate font-semibold">
            <bdi>{business.name}</bdi>
          </p>
        </div>
        <h1 className="text-board-muted truncate">{localize(display.name, locale)}</h1>
      </header>

      <div className="flex min-h-0 flex-1 gap-[2vh] portrait:flex-col">
        <ul
          aria-live="polite"
          style={sizes}
          className="grid min-h-0 flex-1 grid-cols-[repeat(var(--columns),minmax(0,1fr))] grid-rows-[repeat(var(--rows),minmax(0,1fr))] gap-[2vh] portrait:grid-cols-[repeat(var(--rows),minmax(0,1fr))] portrait:grid-rows-[repeat(var(--columns),minmax(0,1fr))]"
        >
          {counters.map(({ id, label, code }) => (
            <li
              key={id}
              className={cn(
                'relative flex flex-col items-center justify-center overflow-hidden rounded-[2vh] text-center transition-colors duration-500',
                'after:pointer-events-none after:absolute after:inset-[1vh] after:rounded-[1.3vh] after:border-[max(2px,0.35vh)] after:border-current',
                fresh.has(id)
                  ? 'bg-accent text-accent-foreground'
                  : code
                    ? 'bg-primary'
                    : 'bg-board-raised text-board-muted after:opacity-30',
              )}
            >
              <span className="max-w-full truncate px-[2vw] text-(length:--label) font-semibold portrait:text-(length:--label-upright)">
                <bdi>{label}</bdi>
              </span>
              <span className="font-display text-(length:--code) leading-none font-semibold tabular-nums portrait:text-(length:--code-upright)">
                <bdi>{code ?? '–'}</bdi>
              </span>
            </li>
          ))}
        </ul>
        {slides.length > 0 && <Slides urls={slides} />}
      </div>

      <footer className="flex items-center justify-between gap-x-6 gap-y-2 max-md:flex-wrap text-[min(4.5vh,5vw)]">
        {next.length > 0 ? (
          <p className="flex min-w-0 items-baseline gap-[1.5vw] overflow-hidden">
            <span className="text-board-muted">{t('next')}</span>
            {next.map((code) => (
              <bdi key={code} className="font-display font-semibold tabular-nums">
                {code}
              </bdi>
            ))}
          </p>
        ) : (
          <p className="text-board-muted">{t('waiting', { count: display.waiting })}</p>
        )}
        <p className="flex shrink-0 items-center gap-4 text-board-muted">
          {state !== 'OPEN' && <span className="text-accent font-semibold">{t(state)}</span>}
          {!online && (
            <span role="status" className="flex items-center gap-2">
              <WifiOff aria-hidden className="size-[1em]" />
              {t('reconnecting')}
            </span>
          )}
          <Sound display={display} />
          {business.branding && <span>Dowr</span>}
        </p>
      </footer>
    </main>
  );
}

/** One picture at a time, next to the numbers. */
function Slides({ urls }: { urls: string[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((value) => value + 1), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);
  const shown = index % urls.length;
  return (
    <div
      aria-hidden
      className="relative w-[43%] overflow-hidden portrait:h-[38%] portrait:w-full rounded-[2vh] bg-board-raised"
    >
      {urls.map((url, position) => (
        <img
          key={url}
          src={url}
          alt=""
          className={cn(
            'absolute inset-0 size-full object-contain transition-opacity duration-700',
            position === shown ? 'opacity-100' : 'opacity-0',
          )}
        />
      ))}
    </div>
  );
}

/** Rings, then reads the number out. Browsers want a click first, after every start of the TV. */
function Sound({ display }: { display: DisplayState }) {
  const t = useTranslations('display');
  const [on, setOn] = useState(false);
  const [missing, setMissing] = useState('');
  const { counters, voices } = display;
  const known = useRef(new Map(counters.map(({ id, calledAt }) => [id, calledAt])));
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const later = (work: () => void, delay: number) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      work();
    }, delay);
    timers.current.add(timer);
  };

  useEffect(() => {
    const before = known.current;
    known.current = new Map(counters.map(({ id, calledAt }) => [id, calledAt]));
    const called = counters.filter(({ id, calledAt }) => calledAt && before.get(id) !== calledAt);
    if (called.length === 0 || !isSoundOn()) return;
    chime();
    later(() => called.forEach(({ code, label }) => announce(code!, label, voices)), CHIME_MS);
  }, [counters, voices]);
  useEffect(() => {
    const running = timers.current;
    // Some browsers load their voices only after the first question
    missingVoices(['fr']);
    return () => running.forEach(clearTimeout);
  }, []);

  const start = async () => {
    setOn(await unlockSound());
    chime();
    const names = missingVoices(voices).map((locale) => LOCALE_NAMES[locale]);
    setMissing(names.join(', '));
    later(() => setMissing(''), NOTICE_MS);
  };
  if (missing) return <span role="status">{t('noVoice', { languages: missing })}</span>;
  if (on) return <Volume2 aria-hidden className="size-[1em]" />;
  return (
    <button
      type="button"
      autoFocus
      onClick={start}
      className="bg-accent text-accent-foreground flex items-center gap-2 rounded-lg px-4 py-1 font-semibold"
    >
      <Volume2 aria-hidden className="size-[1em]" />
      {t('soundOn')}
    </button>
  );
}

/** Counters that have just called someone. Compares states, because a TV's clock may be wrong. */
function useFreshCalls({ counters }: DisplayState) {
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const known = useRef<Map<string, string | null> | null>(null);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const before = known.current;
    known.current = new Map(counters.map(({ id, calledAt }) => [id, calledAt]));
    if (!before) return;
    const called = counters.filter(({ id, calledAt }) => calledAt && before.get(id) !== calledAt);
    if (called.length === 0) return;
    const ids = called.map(({ id }) => id);
    setFresh((current) => new Set([...current, ...ids]));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setFresh((current) => new Set([...current].filter((id) => !ids.includes(id))));
    }, HIGHLIGHT_MS);
    timers.current.add(timer);
  }, [counters]);

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach(clearTimeout);
  }, []);
  return fresh;
}

/** Keeps the screen on, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const keepOn = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (stopped) await lock.release();
      } catch {
        // Low battery or an old browser: the TV's own settings decide
      }
    };
    void keepOn();
    document.addEventListener('visibilitychange', keepOn);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', keepOn);
      void lock?.release();
    };
  }, []);
}
