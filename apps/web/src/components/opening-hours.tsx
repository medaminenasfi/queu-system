import { DAYS, type OpeningHours as Hours } from '@dowr/shared';
import { useTranslations } from 'next-intl';

export function OpeningHours({ hours }: { hours: Hours }) {
  const t = useTranslations('hours');
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
      {DAYS.map((day) => (
        <div key={day} className="contents">
          <dt className="text-muted">{t(day)}</dt>
          <dd className="text-end">
            {hours[day]?.length
              ? hours[day].map(({ open, close }) => (
                  <bdi
                    key={open}
                    dir="ltr"
                    className="ms-4 inline-block font-semibold tabular-nums"
                  >
                    {open} – {close}
                  </bdi>
                ))
              : t('closed')}
          </dd>
        </div>
      ))}
    </dl>
  );
}
