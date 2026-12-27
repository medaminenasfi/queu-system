'use client';

import {
  createEntryPointSchema,
  ENTRY_POINT_TYPES,
  type EntryPointSummary,
  localize,
  type QueueSettings,
  type QueueSetup,
} from '@dowr/shared';
import { Copy, FileDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import {
  Alert,
  controlClass,
  Field,
  FormFooter,
  useAppForm,
  useErrorText,
} from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { api, download } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { NfcWriter } from './nfc-writer';

const schema = createEntryPointSchema.pick({ type: true, label: true });

export function EntryPoints() {
  const t = useTranslations('entryPoints');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { current } = useSession();
  const path = `/businesses/${current?.business.id}/entry-points`;
  const { data, error, reload } = useApi<EntryPointSummary[]>(path);
  const { data: setup } = useApi<QueueSetup>(`/businesses/${current?.business.id}/queues`);
  const queues = setup?.queues ?? [];

  return (
    <>
      <PageTitle>{t('title')}</PageTitle>
      <p className="text-muted -mt-3 mb-6 max-w-prose">{t('intro')}</p>
      <div className="space-y-6">
        <Section title={t('yours')}>
          {error && <Alert kind="error">{errorText(error)}</Alert>}
          {!data && !error && <p className="text-muted">{common('loading')}</p>}
          {data?.length === 0 && <p className="text-muted">{t('empty')}</p>}
          <ul className="divide-border divide-y">
            {data?.map((item) => (
              <EntryPointRow
                key={item.id}
                item={item}
                path={path}
                queues={queues}
                onChange={reload}
              />
            ))}
          </ul>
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
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    await work().catch(setError);
    setBusy(false);
  };

  return (
    <li className="space-y-3 py-5">
      <div>
        <p className="font-medium">{item.label}</p>
        <p className="text-muted text-sm">
          {t(item.type)} · {t('scans', { count: item.scans })}
        </p>
        <p className="mt-1 text-sm break-all">
          <bdi>{item.url}</bdi>
        </p>
      </div>
      {queues.length > 0 && (
        <label className="block max-w-md">
          <span className="mb-1.5 block text-sm font-medium">{t('leadsTo')}</span>
          <select
            value={item.targetId ?? ''}
            disabled={busy}
            onChange={(event) => {
              const body = { targetId: event.target.value || null };
              const save = () => api(`${path}/${item.id}`, { method: 'PATCH', body });
              void run(() => save().then(onChange));
            }}
            className={controlClass}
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
      {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
      <div className="flex flex-wrap items-start gap-2">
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
        <Button
          variant="outline"
          onClick={() => navigator.clipboard.writeText(item.url).then(() => setCopied(true))}
        >
          <Copy aria-hidden className="size-5" />
          {t(copied ? 'copied' : 'copy')}
        </Button>
      </div>
    </li>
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
      <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
        <Field form={form} name="label" label={t('label')} hint={t('labelHint')} />
        <Field form={form} name="type" label={t('type')}>
          {ENTRY_POINT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(type)}
            </option>
          ))}
        </Field>
        <FormFooter form={form} saved={saved} savedText={t('created')}>
          {t('create')}
        </FormFooter>
      </form>
    </Section>
  );
}
