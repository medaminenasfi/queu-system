'use client';

import {
  type BusinessDetails,
  createServiceSchema,
  hasRoom,
  localize,
  type QueueSettings,
  type QueueSetup,
  type ServiceSettings,
  updateQueueSchema,
  updateServiceSchema,
} from '@dowr/shared';
import { LOCALES } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { LocalizedFields } from '@/components/localized-fields';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Alert,
  CheckField,
  Field,
  FormFooter,
  useAppForm,
  useErrorText,
} from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { TvLink } from './tv-link';

export function QueueEditor({ id }: { id: string }) {
  const t = useTranslations('queues');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const locale = useLocale();
  const { data: business, error: businessError } = useBusiness();
  const { data, error, reload } = useApi<QueueSetup>(
    business ? `/businesses/${business.id}/queues` : null,
  );
  const problem = businessError ?? error;
  if (problem) return <Alert kind="error">{errorText(problem)}</Alert>;
  if (!business || !data) return <p className="text-muted">{common('loading')}</p>;
  const queue = data.queues.find((item) => item.id === id);
  if (!queue) return <Alert kind="error">{t('missing')}</Alert>;
  const services = data.queues.flatMap((item) => item.services).filter((item) => item.isActive);

  return (
    <>
      <Link href="/queues" className="text-primary mb-2 inline-block py-2 underline">
        {t('back')}
      </Link>
      <PageTitle>{localize(queue.name, locale)}</PageTitle>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/console" className={buttonVariants()}>
          {t('goConsole')}
        </Link>
        <Link href="/entry-points" className={buttonVariants({ variant: 'outline' })}>
          {t('goCodes')}
        </Link>
      </div>
      <div className="space-y-6">
        <Services
          business={business}
          queue={queue}
          hasRoom={hasRoom(business.plan, 'services', services.length)}
          onChange={reload}
        />
        <Settings business={business} queue={queue} setup={data} onChange={reload} />
        <TvLink business={business} queue={queue} onChange={reload} />
      </div>
    </>
  );
}

function Services({
  business,
  queue,
  hasRoom,
  onChange,
}: {
  business: BusinessDetails;
  queue: QueueSettings;
  hasRoom: boolean;
  onChange: () => void;
}) {
  const t = useTranslations('queues');
  const locale = useLocale();
  const [open, setOpen] = useState<string | null>(null);
  const done = () => {
    setOpen(null);
    onChange();
  };
  return (
    <Section title={t('services')}>
      <ul className="divide-border divide-y">
        {queue.services.map((service) => (
          <li key={service.id} className="py-3">
            {open === service.id ? (
              <ServiceForm business={business} queueId={queue.id} service={service} onDone={done} />
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className={service.isActive ? '' : 'text-muted'}>
                  <span className="font-medium">{localize(service.name, locale)}</span>
                  {' · '}
                  {t('minutesShort', { count: service.avgMinutes })}
                  {!service.isActive && ` · ${t('off')}`}
                </span>
                <Button variant="outline" onClick={() => setOpen(service.id)}>
                  {t('edit')}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {open === 'new' ? (
        <ServiceForm business={business} queueId={queue.id} onDone={done} />
      ) : hasRoom ? (
        <Button variant="outline" className="mt-3" onClick={() => setOpen('new')}>
          {t('addService')}
        </Button>
      ) : (
        <UpgradeNote className="mt-3">{t('upgradeServices')}</UpgradeNote>
      )}
    </Section>
  );
}

function ServiceForm({
  business,
  queueId,
  service,
  onDone,
}: {
  business: BusinessDetails;
  queueId: string;
  service?: ServiceSettings;
  onDone: () => void;
}) {
  const t = useTranslations('queues');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const [error, setError] = useState<unknown>(null);
  const { form, submit } = useAppForm(
    service ? updateServiceSchema : createServiceSchema,
    { name: service?.name ?? {}, avgMinutes: service?.avgMinutes ?? 15 },
    async (body) => {
      await (service
        ? api(`/services/${service.id}`, { method: 'PATCH', body })
        : api(`/queues/${queueId}/services`, { method: 'POST', body }));
      onDone();
    },
  );
  const toggle = () =>
    api(`/services/${service!.id}`, { method: 'PATCH', body: { isActive: !service!.isActive } })
      .then(onDone)
      .catch(setError);

  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-md space-y-4 py-2">
      <LocalizedFields
        form={form}
        name="name"
        label={t('serviceName')}
        languages={business.languages}
      />
      <Field
        form={form}
        name="avgMinutes"
        label={t('minutes')}
        type="number"
        inputMode="numeric"
        min={1}
        max={480}
      />
      {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
      <div className="flex flex-wrap gap-2">
        <FormFooter form={form}>{common('save')}</FormFooter>
        {service && (
          <Button variant="outline" onClick={toggle} className="w-full sm:w-auto">
            {t(service.isActive ? 'turnOff' : 'turnOn')}
          </Button>
        )}
        <Button variant="outline" onClick={onDone} className="w-full sm:w-auto">
          {common('cancel')}
        </Button>
      </div>
    </form>
  );
}

const toNumber = (value: string) => (value === '' || value === null ? null : Number(value));

function Settings({
  business,
  queue,
  setup,
  onChange,
}: {
  business: BusinessDetails;
  queue: QueueSettings;
  setup: QueueSetup;
  onChange: () => void;
}) {
  const t = useTranslations('queues');
  const common = useTranslations('common');
  const isFree = business.plan === 'FREE';
  const { branches, channels, publicUrl } = setup;
  const link = `${publicUrl}/${queue.id}`;
  const { form, submit, saved } = useAppForm(
    updateQueueSchema,
    {
      name: queue.name,
      prefix: queue.prefix,
      phoneRequired: queue.phoneRequired,
      noShowAfterMin: queue.noShowAfterMin,
      autoCallNext: queue.autoCallNext,
      maxSize: queue.maxSize,
      autoClose: queue.autoClose,
      smsAlmost: queue.smsAlmost,
      smsCalled: queue.smsCalled,
      useWhatsapp: queue.useWhatsapp,
      allowRemote: queue.allowRemote,
      checkInMin: queue.checkInMin,
      maxDistance: queue.maxDistance,
      voices: queue.voices,
      branchId: queue.branchId,
      question: queue.question ?? {},
      waitingMessage: queue.waitingMessage ?? {},
    },
    async (body) => {
      await api(`/queues/${queue.id}`, { method: 'PATCH', body });
      onChange();
    },
  );
  return (
    <Section title={t('settings')}>
      <form method="post" noValidate onSubmit={submit} className="max-w-md space-y-5">
        <LocalizedFields form={form} name="name" label={t('name')} languages={business.languages} />
        <Field form={form} name="prefix" label={t('prefix')} hint={t('prefixHint')} dir="ltr" />
        <Field
          form={form}
          name="noShowAfterMin"
          label={t('noShowAfter')}
          hint={t('noShowHint')}
          type="number"
          inputMode="numeric"
          min={1}
          max={30}
        />
        <CheckField
          form={form}
          name="autoCallNext"
          label={t('autoCall')}
          hint={t('autoCallHint')}
        />
        <CheckField form={form} name="phoneRequired" label={t('phoneRequired')} />
        {branches.length > 1 && (
          <Field form={form} name="branchId" label={t('branch')}>
            {branches.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Field>
        )}

        <fieldset className="border-border space-y-5 border-t pt-5">
          <legend className="pe-3 font-semibold">Pro Ultimate</legend>
          {isFree && <UpgradeNote>{t('upgradeSettings')}</UpgradeNote>}
          <Field
            form={form}
            name="maxSize"
            label={t('maxSize')}
            hint={t('maxSizeHint')}
            type="number"
            inputMode="numeric"
            min={1}
            readOnly={isFree}
            options={{ setValueAs: toNumber }}
          />
          <LocalizedFields
            form={form}
            name="question"
            label={t('question')}
            hint={t('questionHint')}
            languages={business.languages}
          />
          <LocalizedFields
            form={form}
            name="waitingMessage"
            label={t('waitingMessage')}
            hint={t('waitingMessageHint')}
            languages={business.languages}
            multiline
          />
          <CheckField
            form={form}
            name="autoClose"
            label={t('autoClose')}
            hint={t('autoCloseHint')}
          />
          {(channels.sms || channels.whatsapp) && (
            <div role="group" aria-label={t('smsTitle')}>
              <p className="font-medium">{t('smsTitle')}</p>
              <p className="text-muted mb-1 text-sm">{t('smsHint')}</p>
              <CheckField form={form} name="smsAlmost" label={t('smsAlmost')} />
              <CheckField form={form} name="smsCalled" label={t('smsCalled')} />
              {channels.whatsapp && (
                <CheckField
                  form={form}
                  name="useWhatsapp"
                  label={t('useWhatsapp')}
                  hint={t('useWhatsappHint')}
                />
              )}
            </div>
          )}
          <div role="group" aria-label={t('remoteTitle')} className="space-y-3">
            <p className="font-medium">{t('remoteTitle')}</p>
            <CheckField
              form={form}
              name="allowRemote"
              label={t('allowRemote')}
              hint={t('allowRemoteHint')}
            />
            {queue.allowRemote && !isFree && (
              <div className="space-y-2">
                <p dir="ltr" className="text-sm break-all">
                  {link}
                </p>
                <CopyButton text={link} />
              </div>
            )}
            <Field
              form={form}
              name="checkInMin"
              label={t('checkInMin')}
              hint={t('checkInHint')}
              type="number"
              inputMode="numeric"
              min={1}
              max={60}
              readOnly={isFree}
            />
          </div>
          <div>
            <Field
              form={form}
              name="maxDistance"
              label={t('maxDistance')}
              hint={t('maxDistanceHint')}
              type="number"
              inputMode="numeric"
              min={50}
              max={5000}
              readOnly={isFree}
              options={{ setValueAs: toNumber }}
            />
            {!isFree && (
              <Link href="/branches" className="text-primary inline-block py-2 underline">
                {t('setLocation')}
              </Link>
            )}
          </div>
          <fieldset>
            <legend className="font-medium">{t('voices')}</legend>
            <p className="text-muted text-sm">{t('voicesHint')}</p>
            <div className="flex flex-wrap gap-x-6">
              {LOCALES.map((locale) => (
                <label key={locale} className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    value={locale}
                    {...form.register('voices')}
                    className="accent-primary size-5"
                  />
                  {LOCALE_NAMES[locale]}
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>
        <FormFooter form={form} saved={saved} savedText={common('saved')}>
          {common('save')}
        </FormFooter>
      </form>
    </Section>
  );
}
