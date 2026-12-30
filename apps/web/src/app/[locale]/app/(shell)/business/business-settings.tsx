'use client';

import {
  type BusinessDetails,
  type Locale,
  LOCALES,
  type OpeningHours,
  updateBusinessSchema,
} from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert, Loading } from '@/components/ui/feedback';
import {
  CheckLine,
  Field,
  FieldError,
  FormFooter,
  useAppForm,
  useErrorText,
} from '@/components/ui/form';
import { PageHeader, Section } from '@/components/ui/section';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { HoursEditor } from './hours-editor';
import { LogoForm } from './logo-form';
import { LookForm } from './look-form';
import { SlidesForm } from './slides-form';

export function BusinessSettings() {
  const t = useTranslations('business');
  const nav = useTranslations('nav');
  const errorText = useErrorText();
  const { current } = useSession();
  const { data, error } = useApi<BusinessDetails>(`/businesses/${current?.business.id}`);

  return (
    <>
      <PageHeader title={t('title')} back={{ href: '/settings', label: nav('settings') }} />
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {!data && !error && <Loading shape="panel" />}
      {data && (
        <div key={data.id} className="space-y-10">
          <ProfileForm business={data} />
          <LogoForm business={data} />
          <LookForm business={data} />
          <SlidesForm business={data} />
          <HoursForm business={data} />
        </div>
      )}
    </>
  );
}

const profileSchema = updateBusinessSchema
  .pick({ name: true, address: true, languages: true })
  .required();

function ProfileForm({ business }: { business: BusinessDetails }) {
  const t = useTranslations('business');
  const common = useTranslations('common');
  const { reload } = useSession();
  const { name, address, languages } = business;
  const { form, submit, saved } = useAppForm(
    profileSchema,
    { name, address: address ?? '', languages },
    async (body) => {
      await api(`/businesses/${business.id}`, { method: 'PATCH', body });
      reload();
    },
  );
  const languagesError = form.formState.errors.languages;

  return (
    <Section title={t('profile')} split>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
        <Field form={form} name="name" label={t('name')} autoComplete="organization" />
        <Field form={form} name="address" label={t('address')} autoComplete="street-address" />
        <fieldset className="col-span-full">
          <legend className="mb-0.5 font-semibold">{t('languages')}</legend>
          <div className="flex flex-wrap gap-x-6">
            {LOCALES.map((locale: Locale) => (
              <CheckLine key={locale} value={locale} {...form.register('languages')}>
                {LOCALE_NAMES[locale]}
              </CheckLine>
            ))}
          </div>
          {languagesError && <FieldError>{t('languagesRequired')}</FieldError>}
        </fieldset>
        <div className="col-span-full space-y-4">
          <FormFooter form={form} saved={saved} savedText={common('saved')}>
            {common('save')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}

function HoursForm({ business }: { business: BusinessDetails }) {
  const t = useTranslations('business');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const [hours, setHours] = useState<OpeningHours>(business.openingHours ?? {});
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | { error: unknown }>('idle');

  async function save() {
    setState('saving');
    try {
      const body = { openingHours: hours };
      await api(`/businesses/${business.id}`, { method: 'PATCH', body });
      setState('saved');
    } catch (error) {
      setState({ error });
    }
  }

  return (
    <Section title={t('hours')} split>
      <HoursEditor
        value={hours}
        onChange={(next) => {
          setHours(next);
          setState('idle');
        }}
      />
      <div className="mt-5 space-y-4">
        {typeof state === 'object' && <Alert kind="error">{errorText(state.error)}</Alert>}
        {state === 'saved' && <Alert kind="success">{common('saved')}</Alert>}
        <Button onClick={save} loading={state === 'saving'} className="w-full sm:w-auto">
          {t('saveHours')}
        </Button>
      </div>
    </Section>
  );
}
