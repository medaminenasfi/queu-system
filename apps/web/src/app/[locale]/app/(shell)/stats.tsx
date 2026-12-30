'use client';

import {
  type BranchSummary,
  type BusinessDetails,
  DAYS,
  type StaffStats,
  STATS_RANGES,
  type StatsDay,
  type StatsHour,
  type StatsOverview,
  type StatsRange,
} from '@dowr/shared';
import { FileDown, MessageSquare } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { type PointerEvent, type ReactNode, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Meter } from '@/components/ui/meter';
import { Panel } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { download } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';

/** The last answer stays while the next one loads: changing the period must not empty the page. */
function useSmooth<T>(path: string) {
  const { data, error } = useApi<T>(path);
  const [kept, setKept] = useState<T>();
  if (data !== undefined && data !== kept) setKept(data);
  return { data: data ?? kept, isOld: data === undefined && kept !== undefined, error };
}
const fade = (isOld: boolean) => cn('transition-opacity duration-150', isOld && 'opacity-50');

export function Stats({ business }: { business: BusinessDetails }) {
  const t = useTranslations('stats');
  const errorText = useErrorText();
  const format = useFormatter();
  const locale = useLocale();
  const [range, setRange] = useState<StatsRange>('today');
  const [branch, setBranch] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const path = `/businesses/${business.id}/stats`;
  const query = `range=${range}${branch && `&branch=${branch}`}`;
  const { data, error, isOld } = useSmooth<StatsOverview>(`${path}/overview?${query}`);
  const isPro = business.plan === 'PRO';
  const { data: branches = [] } = useApi<BranchSummary[]>(
    isPro ? `/businesses/${business.id}/branches` : null,
  );
  const details = data?.details;
  const percent = (value: number) => format.number(value, { style: 'percent' });

  return (
    <section>
      <div className="flex flex-col gap-x-6 gap-y-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <h2 className="text-heading">{t('title')}</h2>
        {isPro && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {branches.length > 1 && (
              <select
                aria-label={t('branch')}
                value={branch}
                onChange={(event) => setBranch(event.target.value)}
                className="control sm:w-52"
              >
                <option value="">{t('allBranches')}</option>
                {branches.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <Segmented
              label={t('range')}
              value={range}
              onChange={setRange}
              segments={(Object.keys(STATS_RANGES) as StatsRange[]).map((value) => ({
                value,
                label: t(value),
              }))}
              className="sm:w-84"
            />
          </div>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {error && <Alert kind="error">{errorText(error)}</Alert>}
        <dl className={cn('grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4', fade(isOld))}>
          <Tile label={t('served')}>{data ? format.number(data.served) : '…'}</Tile>
          {isPro && (
            <>
              <Tile label={t('wait')}>
                {!details
                  ? '…'
                  : details.waitMinutes === null
                    ? '–'
                    : t('minutes', { count: Math.round(details.waitMinutes) })}
              </Tile>
              <Tile label={t('noShow')}>
                {!details ? '…' : details.noShowRate === null ? '–' : percent(details.noShowRate)}
              </Tile>
              <Tile label={t('left')}>{details ? format.number(details.left) : '…'}</Tile>
            </>
          )}
        </dl>
        {!isPro && <UpgradeNote>{t('upgrade')}</UpgradeNote>}

        {isPro && (
          <div className="grid gap-4 xl:grid-cols-2">
            {range !== 'today' && (
              <>
                <DailyWait path={path} query={query} />
                <BusyHours path={path} query={query} />
              </>
            )}
            <Team path={path} query={query} />
            {range !== 'today' && details && details.platforms.length > 0 && (
              <Block title={t('phones')}>
                <dl className="space-y-4">
                  {details.platforms.map(({ platform, tickets, noShows }) => (
                    <div
                      key={platform}
                      className="flex flex-wrap justify-between gap-x-4 gap-y-1.5"
                    >
                      <dt>{t(platform)}</dt>
                      <dd className="font-semibold tabular-nums">
                        {t('outOf', { count: noShows, total: tickets })}
                      </dd>
                      <dd aria-hidden className="w-full">
                        <Meter value={noShows / Math.max(1, tickets)} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </Block>
            )}
          </div>
        )}
        {isPro && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/feedback" className={buttonVariants({ variant: 'outline' })}>
                <MessageSquare aria-hidden className="size-5" />
                {t('feedback')}
              </Link>
              <Button
                variant="outline"
                onClick={() => {
                  setFailure(null);
                  download(`${path}/export?${query}&locale=${locale}`, `dowr-${range}.csv`).catch(
                    setFailure,
                  );
                }}
              >
                <FileDown aria-hidden className="size-5" />
                {t('export')}
              </Button>
            </div>
            <p className="text-muted text-sm">{t('exportHint')}</p>
            {failure !== null && <Alert kind="error">{errorText(failure)}</Alert>}
          </div>
        )}
      </div>
    </section>
  );
}

function Team({ path, query }: { path: string; query: string }) {
  const t = useTranslations('stats');
  const { data = [], isOld } = useSmooth<StaffStats[]>(`${path}/staff?${query}`);
  if (data.length === 0) return null;
  return (
    <Block title={t('staff')} isOld={isOld}>
      <table className="w-full text-start">
        <thead className="text-muted border-border border-b text-sm">
          <tr>
            <th className="py-2 text-start font-normal">{t('person')}</th>
            <th className="px-2 text-end font-normal">{t('servedShort')}</th>
            <th className="px-2 text-end font-normal">{t('noShowShort')}</th>
            <th className="text-end font-normal">{t('serviceTime')}</th>
          </tr>
        </thead>
        <tbody className="divide-border-subtle divide-y">
          {data.map(({ id, name, served, noShows, serviceMinutes }) => (
            <tr key={id}>
              <th scope="row" className="py-3 text-start font-semibold">
                {name ?? t('automatic')}
              </th>
              <td className="px-2 text-end tabular-nums">{served}</td>
              <td className="px-2 text-end tabular-nums">{noShows}</td>
              <td className="text-end whitespace-nowrap tabular-nums">
                {serviceMinutes === null
                  ? '–'
                  : t('minutes', { count: Math.round(serviceMinutes) })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Block>
  );
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border bg-surface flex min-w-0 flex-col-reverse justify-end rounded-xl border px-4 py-4 sm:px-6 sm:py-5">
      <dt className="text-muted text-sm sm:text-base">{label}</dt>
      <dd className="text-3xl leading-tight font-semibold sm:text-4xl">{children}</dd>
    </div>
  );
}

function Block({
  title,
  isOld = false,
  children,
}: {
  title: string;
  isOld?: boolean;
  children: ReactNode;
}) {
  return (
    <Panel className={cn('min-w-0 only:col-span-full', fade(isOld))}>
      <h3 className="text-subheading mb-3">{title}</h3>
      {children}
    </Panel>
  );
}

const ROUND_MINUTES = [4, 10, 20, 30, 40, 60, 80, 120, 180, 240, 360, 480, 720];

/** One bar per day. A finger, a mouse or the arrow keys choose the day to read. */
function DailyWait({ path, query }: { path: string; query: string }) {
  const t = useTranslations('stats');
  const format = useFormatter();
  const { data, isOld } = useSmooth<StatsDay[]>(`${path}/wait-times?${query}`);
  const [picked, setPicked] = useState<string | null>(null);
  if (!data) return null;
  const measured = data.some(({ waitMinutes }) => waitMinutes !== null);
  const longest = Math.max(1, ...data.map(({ waitMinutes }) => waitMinutes ?? 0));
  const max = ROUND_MINUTES.find((minutes) => minutes >= longest) ?? Math.ceil(longest);
  // Dates are already in the shop's timezone
  const dateOf = (date: string) =>
    format.dateTime(new Date(date), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const describe = ({ date, waitMinutes, served }: StatsDay) =>
    t('day', {
      date: dateOf(date),
      count: served,
      wait: waitMinutes === null ? t('noWait') : t('minutes', { count: Math.round(waitMinutes) }),
    });
  const last = data.length - 1;
  const shown = data.findIndex(({ date }) => date === picked);
  const pick = (index: number) => setPicked(data[Math.min(last, Math.max(0, index))]!.date);
  const pickAt = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const { left, right, width } = currentTarget.getBoundingClientRect();
    const isRtl = getComputedStyle(currentTarget).direction === 'rtl';
    pick(Math.floor(((isRtl ? right - clientX : clientX - left) / width) * data.length));
  };

  return (
    <Block title={t('daily')} isOld={isOld}>
      {!measured ? (
        <p className="text-muted">{t('none')}</p>
      ) : (
        <>
          <p className={cn('mb-4 min-h-6 text-sm', shown >= 0 ? 'font-semibold' : 'text-muted')}>
            {shown >= 0 ? describe(data[shown]!) : t('tapDay')}
          </p>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
            <div
              aria-hidden
              className="text-muted flex h-52 -translate-y-2 flex-col justify-between text-end text-xs tabular-nums xl:h-72"
            >
              <span>{t('minutes', { count: max })}</span>
              <span>{max / 2}</span>
              <span>0</span>
            </div>
            <div
              className="has-focus-visible:outline-focus relative h-52 cursor-pointer rounded-sm has-focus-visible:outline-3 has-focus-visible:outline-offset-4 xl:h-72"
              onPointerDown={pickAt}
              onPointerMove={pickAt}
              onPointerLeave={({ pointerType }) => pointerType === 'mouse' && setPicked(null)}
            >
              <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
                <span className="border-border-subtle border-t" />
                <span className="border-border-subtle border-t" />
                <span className="border-border-strong border-t" />
              </div>
              <div aria-hidden className="relative flex h-full items-stretch gap-0.5">
                {data.map(({ date, waitMinutes }, index) => (
                  <div key={date} className="flex min-w-0 flex-1 items-end justify-center">
                    <div
                      style={{ height: `${((waitMinutes ?? 0) / max) * 100}%` }}
                      className={cn(
                        'w-full max-w-6 rounded-t-sm transition-colors',
                        shown >= 0 && shown !== index ? 'bg-primary/45' : 'bg-primary',
                      )}
                    />
                  </div>
                ))}
              </div>
              {/* The same choice for keyboards and screen readers: one stop instead of thirty */}
              <input
                type="range"
                min={0}
                max={last}
                value={shown >= 0 ? shown : last}
                aria-label={t('daily')}
                aria-valuetext={describe(data[shown >= 0 ? shown : last]!)}
                onChange={(event) => pick(event.target.valueAsNumber)}
                onFocus={() => shown < 0 && pick(last)}
                className="pointer-events-none absolute inset-0 size-full opacity-0"
              />
            </div>
            <div
              aria-hidden
              className="text-muted col-start-2 mt-2 flex justify-between text-xs tabular-nums"
            >
              <span>{dateOf(data[0]!.date)}</span>
              <span>{dateOf(data[last]!.date)}</span>
            </div>
          </div>
        </>
      )}
    </Block>
  );
}

/** Five shades, chosen so that the number on each one stays readable. */
const SHADES = [
  { strength: 10, className: 'text-foreground' },
  { strength: 22, className: 'text-foreground' },
  { strength: 38, className: 'text-foreground' },
  { strength: 80, className: 'text-white' },
  { strength: 100, className: 'text-white' },
];

/** A real table, shaded: darker means busier. The numbers are written, so colour is never alone. */
function BusyHours({ path, query }: { path: string; query: string }) {
  const t = useTranslations('stats');
  const day = useTranslations('hours');
  const { data, isOld } = useSmooth<StatsHour[]>(`${path}/heatmap?${query}`);
  if (!data) return null;
  if (data.length === 0) return null;
  const hours = data.map(({ hour }) => hour);
  const [first, last] = [Math.min(...hours), Math.max(...hours)];
  const max = Math.max(...data.map(({ tickets }) => tickets));
  const at = (weekday: number, hour: number) =>
    data.find((item) => item.day === weekday && item.hour === hour)?.tickets ?? 0;

  return (
    <Block title={t('busy')} isOld={isOld}>
      <p className="text-muted mb-4 text-sm">{t('busyText')}</p>
      <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-sm">
        <thead>
          <tr className="text-muted">
            <th scope="col" className="w-11 font-normal">
              <span className="sr-only">{t('hour')}</span>
            </th>
            {DAYS.map((name) => (
              <th key={name} scope="col" abbr={day(name)} className="truncate font-normal">
                {day(`${name}Short`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: last - first + 1 }, (_, index) => first + index).map((hour) => (
            <tr key={hour}>
              <th scope="row" className="text-muted text-start font-normal tabular-nums">
                <bdi>{String(hour).padStart(2, '0')}:00</bdi>
              </th>
              {DAYS.map((name, weekday) => {
                const count = at(weekday, hour);
                const shade = SHADES[Math.ceil((count / max) * SHADES.length) - 1];
                return (
                  <td
                    key={name}
                    style={{
                      background: shade
                        ? `color-mix(in srgb, var(--primary) ${shade.strength}%, var(--surface))`
                        : 'var(--background)',
                    }}
                    className={cn('h-8 rounded-sm tabular-nums', shade?.className)}
                  >
                    {count || <span className="sr-only">0</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Block>
  );
}
