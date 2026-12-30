'use client';

import {
  type BusinessDetails,
  createQueueSchema,
  hasRoom,
  localize,
  type QueueSettings,
  type QueueSetup,
} from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LocalizedFields } from '@/components/localized-fields';
import { Alert, Loading } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { AddButton, LinkRow, Rows, RowsFooter } from '@/components/ui/rows';
import { PageHeader, Panel, Section } from '@/components/ui/section';
import { StateBadge } from '@/components/ui/state-badge';
import { UpgradeNote } from '@/components/upgrade-note';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { Counters } from './counters';

export function Queues() {
  const t = useTranslations('queues');
  const errorText = useErrorText();
  const locale = useLocale();
  const { data: business, error: businessError } = useBusiness();
  const path = `/businesses/${business?.id}/queues`;
  const { data, error, reload } = useApi<QueueSetup>(business ? path : null);
  const [adding, setAdding] = useState(false);

  const problem = businessError ?? error;
  if (problem) return <Alert kind="error">{errorText(problem)}</Alert>;
  if (!business || !data) return <Loading />;
  const isFirst = data.queues.length === 0;

  return (
    <>
      <PageHeader title={t('title')} />
      <div className="space-y-8">
        {isFirst ? (
          <CreateQueue business={business} path={path} setup={data} />
        ) : (
          <Panel className="overflow-hidden p-0 sm:p-0">
            <Rows>
              {data.queues.map((queue) => (
                <LinkRow
                  key={queue.id}
                  href={`/queues/${queue.id}`}
                  title={localize(queue.name, locale)}
                  text={t('serviceCount', {
                    count: queue.services.filter((service) => service.isActive).length,
                  })}
                  end={<StateBadge state={queue.state} />}
                />
              ))}
            </Rows>
            {!adding && (
              <RowsFooter>
                {hasRoom(business.plan, 'queues', data.queues.length) ? (
                  <AddButton onClick={() => setAdding(true)}>{t('add')}</AddButton>
                ) : (
                  <UpgradeNote>{t('upgrade')}</UpgradeNote>
                )}
              </RowsFooter>
            )}
          </Panel>
        )}
        {!isFirst && adding && <CreateQueue business={business} path={path} setup={data} />}
        {!isFirst && <Counters business={business} setup={data} onChange={reload} />}
      </div>
    </>
  );
}

function CreateQueue({
  business,
  path,
  setup: { queues, branches },
}: {
  business: BusinessDetails;
  path: string;
  setup: QueueSetup;
}) {
  const t = useTranslations('queues');
  const router = useRouter();
  const { form, submit } = useAppForm(
    createQueueSchema,
    {
      name: {},
      services: [{ name: {}, avgMinutes: 15 }],
      counterLabel: t('firstCounter'),
      branchId: branches[0]?.id,
    },
    async (body) => {
      const queue = await api<QueueSettings>(path, { method: 'POST', body });
      router.push(`/queues/${queue.id}`);
    },
  );
  return (
    <Section title={t(queues.length === 0 ? 'createFirst' : 'add')}>
      <form
        method="post"
        noValidate
        onSubmit={submit}
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
        <LocalizedFields
          form={form}
          name="name"
          label={t('name')}
          hint={t('nameHint')}
          languages={business.languages}
        />
        <LocalizedFields
          form={form}
          name="services.0.name"
          label={t('firstService')}
          hint={t('serviceHint')}
          languages={business.languages}
        />
        <Field
          form={form}
          name="services.0.avgMinutes"
          label={t('minutes')}
          type="number"
          inputMode="numeric"
          min={1}
          max={480}
        />
        {branches.length > 1 && (
          <Field form={form} name="branchId" label={t('branch')}>
            {branches.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Field>
        )}
        <div className="col-span-full space-y-4">
          <FormFooter form={form}>{t('create')}</FormFooter>
        </div>
      </form>
    </Section>
  );
}
