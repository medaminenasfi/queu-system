'use client';

import { type Day, DAYS, type OpeningHours } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { CheckLine } from '@/components/ui/form';

type Period = { open: string; close: string };
const FIRST: Period = { open: '08:00', close: '18:00' };
const SECOND: Period = { open: '14:00', close: '18:00' };

export function HoursEditor({
  value,
  onChange,
}: {
  value: OpeningHours;
  onChange: (value: OpeningHours) => void;
}) {
  const t = useTranslations('hours');
  const set = (day: Day, periods: Period[]) => onChange({ ...value, [day]: periods });

  return (
    <ul className="divide-border-subtle -my-3 divide-y">
      {DAYS.map((day) => {
        const periods = value[day] ?? [];
        const edit = (index: number, change: Partial<Period>) =>
          set(
            day,
            periods.map((period, i) => (i === index ? { ...period, ...change } : period)),
          );
        return (
          <li key={day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-6">
            <CheckLine
              checked={periods.length > 0}
              onChange={(event) => set(day, event.target.checked ? [FIRST] : [])}
              className="shrink-0 font-semibold sm:w-36"
            >
              {t(day)}
            </CheckLine>
            {periods.length === 0 ? (
              <span className="text-muted max-sm:-mt-2 max-sm:ps-8 sm:py-2.5">{t('closed')}</span>
            ) : (
              <div className="flex flex-1 flex-col items-start gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-5">
                {periods.map((period, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <TimeInput
                      label={`${t(day)}, ${t('opens')}`}
                      value={period.open}
                      onChange={(open) => edit(index, { open })}
                    />
                    <span aria-hidden>–</span>
                    <TimeInput
                      label={`${t(day)}, ${t('closes')}`}
                      value={period.close}
                      onChange={(close) => edit(index, { close })}
                    />
                    {period.close < period.open && (
                      <span className="text-muted text-sm">{t('nextDay')}</span>
                    )}
                  </div>
                ))}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-primary max-lg:-ms-3.5 hover:text-primary"
                  onClick={() =>
                    set(
                      day,
                      periods.length === 1
                        ? [{ ...periods[0]!, close: '12:00' }, SECOND]
                        : periods.slice(0, 1),
                    )
                  }
                >
                  {t(periods.length === 1 ? 'addBreak' : 'removeBreak')}
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function TimeInput(props: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <input
      type="time"
      required
      aria-label={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value)}
      className="control w-36 px-3 tabular-nums"
    />
  );
}
