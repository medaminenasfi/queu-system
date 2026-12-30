'use client';

import {
  type BusinessDetails,
  createServiceSchema,
  hasRoom,
  LOCALES,
  localize,
  type QueueSettings,
  type QueueSetup,
  type ServiceSettings,
  updateQueueSchema,
  updateServiceSchema,
} from '@dowr/shared';
import { Megaphone, QrCode } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId, useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { LocalizedFields } from '@/components/localized-fields';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, Loading, Notice } from '@/components/ui/feedback';
import {
  CheckField,
  CheckLine,
  Field,
  FormFooter,
  useAppForm,
  useErrorText,
} from '@/components/ui/form';
import { AddButton, Row, Rows, RowsFooter } from '@/components/ui/rows';
import { PageHeader, Section } from '@/components/ui/section';
import { StateBadge } from '@/components/ui/state-badge';
import { UpgradeNote } from '@/components/upgrade-note';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { useApi } from '@/lib/use-api';
import { useBusiness } from '@/lib/use-business';
import { rememberQueue } from '../../console/queue-choice';
import { TvLink } from './tv-link';

export function QueueEditor({ id }: { id: string }) {
  const t = useTranslations('queues');
  const errorText = useErrorText();
  const locale = useLocale();
  const { data: business, error: businessError } = useBusiness();
  const { data, error, reload } = useApi<QueueSetup>(
    business ? `/businesses/${business.id}/queues` : null,
  );
  const problem = businessError ?? error;
  if (problem) return <Alert kind="error">{errorText(problem)}</Alert>;
  if (!business || !data) return <Loading />;
  const queue = data.queues.find((item) => item.id === id);
  if (!queue) return <Alert kind="error">{t('missing')}</Alert>;
  const services = data.queues.flatMap((item) => item.services).filter((item) => item.isActive);

  return (
    <>
      <PageHeader
        title={localize(queue.name, locale)}
        back={{ href: '/queues', label: t('back') }}
        badge={<StateBadge state={queue.state} />}
        actions={
          <>
            <Link href="/entry-points" className={buttonVariants({ variant: 'outline' })}>
              <QrCode aria-hidden className="size-5" />
              {t('goCodes')}
            </Link>
            <Link href="/console" onClick={() => rememberQueue(id)} className={buttonVariants()}>
              <Megaphone aria-hidden className="size-5" />
              {t('goConsole')}
            </Link>
          </>
        }
      />
      <div className="space-y-8">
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
    <Section title={t('services')} flush>
      <Rows>
        {queue.services.map((service) => (
          <Row key={service.id}>
            {open === service.id ? (
              <ServiceForm business={business} queueId={queue.id} service={service} onDone={done} />
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className={service.isActive ? '' : 'text-muted'}>
                  <span className="font-semibold">{localize(service.name, locale)}</span>
                  {' · '}
                  {t('minutesShort', { count: service.avgMinutes })}
                  {!service.isActive && ` · ${t('off')}`}
                </span>
                <Button variant="outline" size="sm" onClick={() => setOpen(service.id)}>
                  {t('edit')}
                </Button>
              </div>
            )}
          </Row>
        ))}
      </Rows>
      <RowsFooter>
        {open === 'new' ? (
          <ServiceForm business={business} queueId={queue.id} onDone={done} />
        ) : hasRoom ? (
          <AddButton onClick={() => setOpen('new')}>{t('addService')}</AddButton>
        ) : (
          <UpgradeNote>{t('upgradeServices')}</UpgradeNote>
        )}
      </RowsFooter>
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
    <form
      method="post"
      noValidate
      onSubmit={submit}
      className="grid gap-x-6 gap-y-5 py-2 md:grid-cols-2"
    >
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
      <div className="col-span-full flex flex-wrap gap-2">
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
        <FormFooter form={form}>{common('save')}</FormFooter>
        {service && (
          <Button variant="outline" onClick={toggle} className="w-full sm:w-auto">
            {t(service.isActive ? 'turnOff' : 'turnOn')}
          </Button>
        )}
        <Button variant="ghost" onClick={onDone} className="w-full sm:w-auto">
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
      <form
        method="post"
        noValidate
        onSubmit={submit}
        // Fields must not hide behind the bar with the button
        className="space-y-7 [&_:is(a,button,input,select,textarea)]:scroll-mb-28"
      >
        <div className={GRID}>
          <LocalizedFields
            form={form}
            name="name"
            label={t('name')}
            languages={business.languages}
          />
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
          {branches.length > 1 && (
            <Field form={form} name="branchId" label={t('branch')}>
              {branches.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Field>
          )}
          <div className="col-span-full">
            <CheckField
              form={form}
              name="autoCallNext"
              label={t('autoCall')}
              hint={t('autoCallHint')}
            />
            <CheckField form={form} name="phoneRequired" label={t('phoneRequired')} />
          </div>
        </div>

        <div role="group" aria-labelledby="pro-settings" className="space-y-7">
          <div className="border-border border-t pt-7">
            <h3 id="pro-settings" className="text-heading font-display">
              Pro Ultimate
            </h3>
            {isFree && (
              <Notice tone="info" className="mt-3">
                <UpgradeNote className="text-inherit">{t('upgradeSettings')}</UpgradeNote>
              </Notice>
            )}
          </div>
          <div className={GRID}>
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
            <CheckField
              form={form}
              name="autoClose"
              label={t('autoClose')}
              hint={t('autoCloseHint')}
            />
          </div>

          {(channels.sms || channels.whatsapp) && (
            <Group title={t('smsTitle')} hint={t('smsHint')}>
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
            </Group>
          )}

          <Group title={t('remoteTitle')}>
            <CheckField
              form={form}
              name="allowRemote"
              label={t('allowRemote')}
              hint={t('allowRemoteHint')}
            />
            {queue.allowRemote && !isFree && (
              <div className="bg-background my-3 space-y-3 rounded-lg p-4">
                <p dir="ltr" className="text-sm break-all">
                  {link}
                </p>
                <CopyButton text={link} />
              </div>
            )}
            <div className={cn(GRID, 'mt-4')}>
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
                  <Link href="/branches" className="link inline-block py-2">
                    {t('setLocation')}
                  </Link>
                )}
              </div>
            </div>
          </Group>

          <Group title={t('voices')} hint={t('voicesHint')}>
            <div className="flex flex-wrap gap-x-7">
              {LOCALES.map((locale) => (
                <CheckLine key={locale} value={locale} {...form.register('voices')}>
                  {LOCALE_NAMES[locale]}
                </CheckLine>
              ))}
            </div>
          </Group>
        </div>

        {/* A long form: the button stays in view, above the menu of phones */}
        <div className="border-border bg-surface sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] -mx-5 -mb-5 flex flex-col gap-3 rounded-b-xl border-t px-5 py-4 sm:-mx-6 sm:-mb-6 sm:px-6 md:bottom-0">
          <FormFooter
            form={form}
            saved={saved}
            savedText={common('saved')}
            className="w-full sm:w-fit"
          >
            {common('save')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}

const GRID = 'grid items-start gap-x-6 gap-y-5 md:grid-cols-2';

/** Settings that belong together: their name on the left where there is room. */
function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={id}
      className="border-border-subtle grid gap-x-8 gap-y-2 border-t pt-6 xl:grid-cols-[16rem_minmax(0,1fr)]"
    >
      <div className="xl:pt-2">
        <h4 id={id} className="font-semibold">
          {title}
        </h4>
        {hint && <p className="text-muted mt-0.5 text-sm">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
