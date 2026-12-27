'use client';

import { type Day, DAYS, type OpeningHours } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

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
    <ul className="divide-border divide-y">
      {DAYS.map((day) => {
        const periods = value[day] ?? [];
        const edit = (index: number, change: Partial<Period>) =>
          set(
            day,
            periods.map((period, i) => (i === index ? { ...period, ...change } : period)),
          );
        return (
          <li key={day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-6">
            <label className="flex min-h-11 items-center gap-3 font-medium sm:w-40">
              <input
                type="checkbox"
                checked={periods.length > 0}
                onChange={(event) => set(day, event.target.checked ? [FIRST] : [])}
                className="accent-primary size-5"
              />
              {t(day)}
            </label>
            {periods.length === 0 ? (
              <span className="text-muted sm:py-2.5">{t('closed')}</span>
            ) : (
              <div className="space-y-2">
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
                  variant="outline"
                  className="px-3 text-sm"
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
      className="border-border h-11 rounded-lg border px-2"
    />
  );
}
