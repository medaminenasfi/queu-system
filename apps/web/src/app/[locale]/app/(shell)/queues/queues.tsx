'use client';

import {
  type BusinessDetails,
  createQueueSchema,
  hasRoom,
  localize,
  type QueueSettings,
  type QueueSetup,
} from '@dowr/shared';
import { ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LocalizedFields } from '@/components/localized-fields';
import { Button } from '@/components/ui/button';
import { Alert, Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { Counters } from './counters';

export function Queues() {
  const t = useTranslations('queues');
  const common = useTranslations('common');
  const console = useTranslations('console');
  const errorText = useErrorText();
  const locale = useLocale();
  const { data: business, error: businessError } = useBusiness();
  const path = `/businesses/${business?.id}/queues`;
  const { data, error, reload } = useApi<QueueSetup>(business ? path : null);
  const [adding, setAdding] = useState(false);

  const problem = businessError ?? error;
  if (problem) return <Alert kind="error">{errorText(problem)}</Alert>;
  if (!business || !data) return <p className="text-muted">{common('loading')}</p>;
  const isFirst = data.queues.length === 0;

  return (
    <>
      <PageTitle>{t('title')}</PageTitle>
      <div className="space-y-6">
        {!isFirst && (
          <ul className="border-border bg-surface divide-border divide-y rounded-xl border">
            {data.queues.map((queue) => (
              <li key={queue.id}>
                <Link
                  href={`/queues/${queue.id}`}
                  className="flex min-h-16 items-center gap-4 px-5 py-3"
                >
                  <span className="flex-1">
                    <span className="block font-medium">{localize(queue.name, locale)}</span>
                    <span className="text-muted text-sm">
                      {console(queue.state)} ·{' '}
                      {t('serviceCount', {
                        count: queue.services.filter((service) => service.isActive).length,
                      })}
                    </span>
                  </span>
                  <ChevronRight aria-hidden className="text-muted size-5 rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {isFirst || adding ? (
          <CreateQueue business={business} path={path} setup={data} />
        ) : hasRoom(business.plan, 'queues', data.queues.length) ? (
          <Button variant="outline" onClick={() => setAdding(true)}>
            {t('add')}
          </Button>
        ) : (
          <UpgradeNote>{t('upgrade')}</UpgradeNote>
        )}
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
      <form method="post" noValidate onSubmit={submit} className="max-w-md space-y-5">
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
        <FormFooter form={form}>{t('create')}</FormFooter>
      </form>
    </Section>
  );
}
