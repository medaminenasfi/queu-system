'use client';

import {
  type BusinessDetails,
  DAYS,
  STATS_RANGES,
  type StatsDay,
  type StatsHour,
  type StatsOverview,
  type StatsRange,
} from '@dowr/shared';
import { useFormatter, useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { buttonVariants } from '@/components/ui/button';
import { Alert, useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';

export function Stats({ business }: { business: BusinessDetails }) {
  const t = useTranslations('stats');
  const errorText = useErrorText();
  const format = useFormatter();
  const [range, setRange] = useState<StatsRange>('today');
  const path = `/businesses/${business.id}/stats`;
  const { data, error } = useApi<StatsOverview>(`${path}/overview?range=${range}`);
  const isPro = business.plan === 'PRO';
  const details = data?.details;
  const percent = (value: number) => format.number(value, { style: 'percent' });

  return (
    <Section title={t('title')}>
      {isPro && (
        <div
          role="group"
          aria-label={t('range')}
          className="border-border bg-background mb-5 grid max-w-md grid-cols-3 gap-1 rounded-lg border p-1"
        >
          {(Object.keys(STATS_RANGES) as StatsRange[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={range === value}
              onClick={() => setRange(value)}
              className={cn(
                'min-h-11 rounded-md px-1 text-sm font-medium sm:text-base',
                range === value ? 'bg-primary text-primary-foreground' : 'text-muted',
              )}
            >
              {t(value)}
            </button>
          ))}
        </div>
      )}
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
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
      {!isPro && <UpgradeNote className="mt-5">{t('upgrade')}</UpgradeNote>}

      {isPro && range !== 'today' && (
        <>
          <DailyWait key={range} path={path} range={range} />
          <BusyHours path={path} range={range} />
        </>
      )}
      {details && details.platforms.length > 0 && range !== 'today' && (
        <Block title={t('phones')}>
          <dl className="max-w-sm">
            {details.platforms.map(({ platform, tickets, noShows }) => (
              <div key={platform} className="flex justify-between gap-4 py-1.5">
                <dt>{t(platform)}</dt>
                <dd className="font-medium">{t('outOf', { count: noShows, total: tickets })}</dd>
              </div>
            ))}
          </dl>
        </Block>
      )}
      {isPro && (
        <Link
          href="/feedback"
          className={buttonVariants({ variant: 'outline', className: 'mt-6 w-full sm:w-auto' })}
        >
          {t('feedback')}
        </Link>
      )}
    </Section>
  );
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="text-3xl font-semibold">{children}</dd>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-border mt-6 border-t pt-5">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/** One bar per day. Tapping works like hovering, because owners use a phone. */
function DailyWait({ path, range }: { path: string; range: StatsRange }) {
  const t = useTranslations('stats');
  const format = useFormatter();
  const { data } = useApi<StatsDay[]>(`${path}/wait-times?range=${range}`);
  const [picked, setPicked] = useState<number | null>(null);
  if (!data) return null;
  const measured = data.some(({ waitMinutes }) => waitMinutes !== null);
  const max = Math.max(1, ...data.map(({ waitMinutes }) => waitMinutes ?? 0));
  // Dates are already in the shop's timezone
  const dateOf = (date: string) =>
    format.dateTime(new Date(date), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const describe = ({ date, waitMinutes, served }: StatsDay) =>
    t('day', {
      date: dateOf(date),
      count: served,
      wait: waitMinutes === null ? t('noWait') : t('minutes', { count: Math.round(waitMinutes) }),
    });

  return (
    <Block title={t('daily')}>
      {!measured ? (
        <p className="text-muted">{t('none')}</p>
      ) : (
        <>
          <p aria-live="polite" className="text-muted mb-3 min-h-6 text-sm">
            {picked === null ? t('tapDay') : describe(data[picked]!)}
          </p>
          <div className="border-border relative flex h-36 items-stretch gap-0.5 border-t border-b">
            <span className="text-muted bg-surface absolute start-0 top-0 pe-1 text-xs">
              {t('minutes', { count: Math.round(max) })}
            </span>
            {data.map((day, index) => (
              <button
                key={day.date}
                type="button"
                aria-label={describe(day)}
                onClick={() => setPicked(index)}
                onPointerEnter={() => setPicked(index)}
                onFocus={() => setPicked(index)}
                className="flex min-w-0 flex-1 items-end justify-center"
              >
                <span
                  style={{ height: `${((day.waitMinutes ?? 0) / max) * 80}%` }}
                  className={cn(
                    'w-full max-w-6 rounded-t-sm',
                    picked === index ? 'bg-primary-hover' : 'bg-primary/75',
                  )}
                />
              </button>
            ))}
          </div>
          <div aria-hidden className="text-muted mt-1.5 flex justify-between text-xs">
            <span>{dateOf(data[0]!.date)}</span>
            <span>{dateOf(data.at(-1)!.date)}</span>
          </div>
        </>
      )}
    </Block>
  );
}

/** A real table, shaded: darker means busier. The numbers are written, so colour is never alone. */
function BusyHours({ path, range }: { path: string; range: StatsRange }) {
  const t = useTranslations('stats');
  const day = useTranslations('hours');
  const { data } = useApi<StatsHour[]>(`${path}/heatmap?range=${range}`);
  if (!data) return null;
  if (data.length === 0) return null;
  const hours = data.map(({ hour }) => hour);
  const [first, last] = [Math.min(...hours), Math.max(...hours)];
  const max = Math.max(...data.map(({ tickets }) => tickets));
  const at = (weekday: number, hour: number) =>
    data.find((item) => item.day === weekday && item.hour === hour)?.tickets ?? 0;

  return (
    <Block title={t('busy')}>
      <p className="text-muted mb-3 text-sm">{t('busyText')}</p>
      <table className="w-full max-w-xl table-fixed border-separate border-spacing-0.5 text-center text-sm">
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
              <th scope="row" className="text-muted text-start font-normal">
                <bdi>{String(hour).padStart(2, '0')}:00</bdi>
              </th>
              {DAYS.map((name, weekday) => {
                const count = at(weekday, hour);
                const strength = count / max;
                return (
                  <td
                    key={name}
                    style={{
                      background: `color-mix(in srgb, var(--primary) ${Math.round(strength * 100)}%, var(--background))`,
                    }}
                    className={cn(
                      'h-8 rounded-sm tabular-nums',
                      strength > 0.6 ? 'text-white' : 'text-foreground',
                    )}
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
