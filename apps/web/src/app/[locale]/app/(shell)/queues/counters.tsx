'use client';

import {
  type BusinessDetails,
  type CounterSettings,
  createCounterSchema,
  hasRoom,
  localize,
  type MemberSummary,
  type QueueSetup,
  updateCounterSchema,
} from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { CheckLine, Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { AddButton, Row, Rows, RowsFooter } from '@/components/ui/rows';
import { Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

interface Props {
  business: BusinessDetails;
  setup: QueueSetup;
  onChange: () => void;
}

export function Counters({ business, setup, onChange }: Props) {
  const t = useTranslations('counters');
  const [open, setOpen] = useState<string | null>(null);
  const active = setup.counters.filter((counter) => counter.isActive).length;
  const done = () => {
    setOpen(null);
    onChange();
  };

  return (
    <Section title={t('title')} description={t('intro')} flush>
      <Rows>
        {setup.counters.map((counter) => (
          <Row key={counter.id}>
            {open === counter.id ? (
              <CounterForm business={business} setup={setup} counter={counter} onDone={done} />
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className={counter.isActive ? 'font-semibold' : 'text-muted'}>
                  {counter.label}
                  {!counter.isActive && ` · ${t('off')}`}
                </span>
                <Button variant="outline" size="sm" onClick={() => setOpen(counter.id)}>
                  {t('edit')}
                </Button>
              </div>
            )}
          </Row>
        ))}
      </Rows>
      <RowsFooter>
        {open === 'new' ? (
          <CounterForm business={business} setup={setup} onDone={done} />
        ) : hasRoom(business.plan, 'counters', active) ? (
          <AddButton onClick={() => setOpen('new')}>{t('add')}</AddButton>
        ) : (
          <UpgradeNote>{t('upgrade')}</UpgradeNote>
        )}
      </RowsFooter>
    </Section>
  );
}

function CounterForm({
  business,
  setup,
  counter,
  onDone,
}: Omit<Props, 'onChange'> & { counter?: CounterSettings; onDone: () => void }) {
  const t = useTranslations('counters');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const locale = useLocale();
  const { current } = useSession();
  // Only the owner can see the list of members
  const isOwner = current?.role === 'OWNER';
  const { data: members } = useApi<MemberSummary[]>(
    isOwner ? `/businesses/${business.id}/members` : null,
  );
  const { form, submit } = useAppForm(
    counter ? updateCounterSchema : createCounterSchema,
    {
      label: counter?.label ?? '',
      memberId: counter?.memberId ?? '',
      queueIds: counter?.queueIds ?? setup.queues.map((queue) => queue.id),
    },
    async (body) => {
      await (counter
        ? api(`/counters/${counter.id}`, { method: 'PATCH', body })
        : api(`/businesses/${business.id}/counters`, { method: 'POST', body }));
      onDone();
    },
  );
  const [error, setError] = useState<unknown>(null);
  const toggle = () =>
    api(`/counters/${counter!.id}`, { method: 'PATCH', body: { isActive: !counter!.isActive } })
      .then(onDone)
      .catch(setError);

  return (
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="grid gap-x-6 gap-y-5 py-2 md:grid-cols-2"
    >
      <Field form={form} name="label" label={t('label')} hint={t('labelHint')} />
      {isOwner && business.plan === 'PRO' && (
        <Field form={form} name="memberId" label={t('person')} hint={t('personHint')}>
          <option value="">{t('noPerson')}</option>
          {members?.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </Field>
      )}
      {setup.queues.length > 1 && (
        <fieldset>
          <legend className="mb-1 font-semibold">{t('queues')}</legend>
          {setup.queues.map((queue) => (
            <CheckLine key={queue.id} value={queue.id} {...form.register('queueIds')}>
              {localize(queue.name, locale)}
            </CheckLine>
          ))}
        </fieldset>
      )}
      <div className="col-span-full flex flex-wrap gap-2">
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
        <FormFooter form={form}>{common('save')}</FormFooter>
        {counter && (
          <Button variant="outline" onClick={toggle} className="w-full sm:w-auto">
            {t(counter.isActive ? 'turnOff' : 'turnOn')}
          </Button>
        )}
        <Button variant="ghost" onClick={onDone} className="w-full sm:w-auto">
          {common('cancel')}
        </Button>
      </div>
    </form>
  );
}
