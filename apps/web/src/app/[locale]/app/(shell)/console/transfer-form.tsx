'use client';

import { localize, type QueueSetup, transferSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import type { Run } from './counter-card';

/** To another service or counter. Several queues: the queue's name comes first. */
export function TransferForm({
  ticketId,
  setup,
  run,
}: {
  ticketId: string;
  setup: QueueSetup;
  run: Run;
}) {
  const t = useTranslations('console');
  const locale = useLocale();
  const { form, submit } = useAppForm(transferSchema, { serviceId: '', counterId: '' }, (body) =>
    run(`/tickets/${ticketId}/transfer`, body),
  );
  const serviceId = form.watch('serviceId');
  const target = setup.queues.find(({ services }) => services.some(({ id }) => id === serviceId));
  const counters = setup.counters.filter(
    ({ isActive, queueIds }) => isActive && target && queueIds.includes(target.id),
  );
  return (
    <details>
      <summary className="text-primary min-h-11 cursor-pointer py-2.5 font-medium">
        {t('transfer')}
      </summary>
      <form method="post" noValidate onSubmit={submit} className="space-y-3 pb-2 text-start">
        <Field form={form} name="serviceId" label={t('transferTo')} hint={t('transferHint')}>
          <option value="" />
          {setup.queues.map((queue) => (
            <optgroup key={queue.id} label={localize(queue.name, locale)}>
              {queue.services
                .filter(({ isActive }) => isActive)
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {localize(name, locale)}
                  </option>
                ))}
            </optgroup>
          ))}
        </Field>
        {counters.length > 1 && (
          <Field form={form} name="counterId" label={t('transferCounter')}>
            <option value="">{t('anyCounter')}</option>
            {counters.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Field>
        )}
        <FormFooter form={form}>{t('send')}</FormFooter>
      </form>
    </details>
  );
}
