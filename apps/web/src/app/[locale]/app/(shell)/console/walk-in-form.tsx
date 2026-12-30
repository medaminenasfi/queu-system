'use client';

import { type CounterSettings, localize, type QueueSettings, walkInSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Panel } from '@/components/ui/section';
import { api } from '@/lib/api';
import { useBusiness } from '@/lib/use-business';

/** For customers without a smartphone. */
export function WalkInForm({
  queue,
  counters,
  onAdded,
  onClose,
}: {
  queue: QueueSettings;
  counters: CounterSettings[];
  onAdded: () => Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations('console');
  const join = useTranslations('join');
  const locale = useLocale();
  const { data: business } = useBusiness();
  const services = queue.services.filter((service) => service.isActive);
  const persons =
    business?.plan === 'PRO'
      ? counters.filter(
          ({ memberId, isActive, queueIds }) => memberId && isActive && queueIds.includes(queue.id),
        )
      : [];
  const [code, setCode] = useState<string | null>(null);
  const { form, submit } = useAppForm(
    walkInSchema,
    {
      serviceId: services[0]?.id ?? '',
      preferredCounterId: '',
      customerName: '',
      phone: '',
    },
    async (body) => {
      setCode(null);
      const ticket = await api<{ code: string }>(`/queues/${queue.id}/tickets`, {
        method: 'POST',
        body,
      });
      form.reset();
      setCode(ticket.code);
      await onAdded();
    },
  );

  return (
    <Panel className="animate-rise sm:p-5">
      <h2 className="text-heading mb-4">{t('add')}</h2>
      <form method="post" noValidate onSubmit={submit} className="space-y-4">
        <Field form={form} name="customerName" label={join('name')} />
        {services.length > 1 && (
          <Field form={form} name="serviceId" label={t('service')}>
            {services.map(({ id, name }) => (
              <option key={id} value={id}>
                {localize(name, locale)}
              </option>
            ))}
          </Field>
        )}
        {persons.length > 0 && (
          <Field form={form} name="preferredCounterId" label={join('person')}>
            <option value="">{join('anyone')}</option>
            {persons.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Field>
        )}
        <Field form={form} name="phone" label={join('phone')} type="tel" dir="ltr" />
        {code && <Alert kind="success">{t('added', { code })}</Alert>}
        <div className="flex flex-wrap gap-2">
          <FormFooter form={form}>{t('giveNumber')}</FormFooter>
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            {t('close')}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
