'use client';

import {
  createEntryPointSchema,
  ENTRY_POINT_TYPES,
  type EntryPointSummary,
  localize,
  type QueueSettings,
  type QueueSetup,
} from '@dowr/shared';
import { FileDown, Nfc, QrCode } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert, EmptyState, Loading } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { Row, Rows } from '@/components/ui/rows';
import { PageHeader, Section } from '@/components/ui/section';
import { api, download } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { NfcWriter } from './nfc-writer';

const schema = createEntryPointSchema.pick({ type: true, label: true });

export function EntryPoints() {
  const t = useTranslations('entryPoints');
  const errorText = useErrorText();
  const { current } = useSession();
  const path = `/businesses/${current?.business.id}/entry-points`;
  const { data, error, reload } = useApi<EntryPointSummary[]>(path);
  const { data: setup } = useApi<QueueSetup>(`/businesses/${current?.business.id}/queues`);
  const queues = setup?.queues ?? [];

  return (
    <>
      <PageHeader title={t('title')} description={t('intro')} />
      <div className="space-y-8">
        <Section title={t('yours')} flush>
          {error && <Alert kind="error">{errorText(error)}</Alert>}
          {!data && !error && (
            <div className="p-5">
              <Loading shape="rows" />
            </div>
          )}
          {data?.length === 0 && <EmptyState icon={QrCode} title={t('empty')} />}
          <Rows>
            {data?.map((item) => (
              <EntryPointRow
                key={item.id}
                item={item}
                path={path}
                queues={queues}
                onChange={reload}
              />
            ))}
          </Rows>
        </Section>
        <CreateForm key={path} path={path} onCreated={reload} />
      </div>
    </>
  );
}

function EntryPointRow({
  item,
  path,
  queues,
  onChange,
}: {
  item: EntryPointSummary;
  path: string;
  queues: QueueSettings[];
  onChange: () => void;
}) {
  const t = useTranslations('entryPoints');
  const locale = useLocale();
  const errorText = useErrorText();
  const Icon = item.type === 'QR' ? QrCode : Nfc;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    await work().catch(setError);
    setBusy(false);
  };

  return (
    <Row className="py-5">
      <div className="grid gap-x-8 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
        <div className="flex min-w-0 gap-4">
          <span className="bg-primary text-primary-foreground grid size-12 shrink-0 place-items-center rounded-lg">
            <Icon aria-hidden className="size-6" />
          </span>
          <div className="min-w-0">
            <p className="text-lg leading-snug font-semibold">{item.label}</p>
            <p className="text-muted text-sm">
              {t(item.type)} · {t('scans', { count: item.scans })}
            </p>
            <p className="text-secondary mt-1 text-sm break-all">
              <bdi>{item.url}</bdi>
            </p>
          </div>
        </div>
        {queues.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">{t('leadsTo')}</span>
            <select
              value={item.targetId ?? ''}
              disabled={busy}
              onChange={(event) => {
                const body = { targetId: event.target.value || null };
                const save = () => api(`${path}/${item.id}`, { method: 'PATCH', body });
                void run(() => save().then(onChange));
              }}
              className="control"
            >
              <option value="">{t('allQueues')}</option>
              {queues.map(({ id, name }) => (
                <option key={id} value={id}>
                  {localize(name, locale)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {error !== null && (
        <div className="mt-4">
          <Alert kind="error">{errorText(error)}</Alert>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-start gap-2 sm:ps-16">
        <Button
          variant={item.type === 'QR' ? 'primary' : 'outline'}
          disabled={busy}
          onClick={() =>
            run(() => download(`${path}/${item.id}/poster.pdf`, `dowr-${item.label}.pdf`))
          }
        >
          <FileDown aria-hidden className="size-5" />
          {t('poster')}
        </Button>
        {item.type === 'NFC' && <NfcWriter url={item.url} />}
        <CopyButton text={item.url} />
      </div>
    </Row>
  );
}

function CreateForm({ path, onCreated }: { path: string; onCreated: () => void }) {
  const t = useTranslations('entryPoints');
  const { form, submit, saved } = useAppForm(schema, { type: 'QR', label: '' }, async (body) => {
    await api(path, { method: 'POST', body });
    form.reset();
    onCreated();
  });

  return (
    <Section title={t('add')}>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
        <Field form={form} name="label" label={t('label')} hint={t('labelHint')} />
        <Field form={form} name="type" label={t('type')}>
          {ENTRY_POINT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(type)}
            </option>
          ))}
        </Field>
        <div className="col-span-full space-y-4">
          <FormFooter form={form} saved={saved} savedText={t('created')}>
            {t('create')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}
