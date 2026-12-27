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
import { Alert, Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';
import { HoursEditor } from './hours-editor';
import { LogoForm } from './logo-form';
import { LookForm } from './look-form';
import { SlidesForm } from './slides-form';

export function BusinessSettings() {
  const t = useTranslations('business');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { current } = useSession();
  const { data, error } = useApi<BusinessDetails>(`/businesses/${current?.business.id}`);

  return (
    <>
      <PageTitle>{t('title')}</PageTitle>
      {error && <Alert kind="error">{errorText(error)}</Alert>}
      {!data && !error && <p className="text-muted">{common('loading')}</p>}
      {data && (
        <div key={data.id} className="space-y-6">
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
    <Section title={t('profile')}>
      <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
        <Field form={form} name="name" label={t('name')} autoComplete="organization" />
        <Field form={form} name="address" label={t('address')} autoComplete="street-address" />
        <fieldset>
          <legend className="mb-1.5 font-medium">{t('languages')}</legend>
          <div className="flex flex-wrap gap-x-6">
            {LOCALES.map((locale: Locale) => (
              <label key={locale} className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  value={locale}
                  {...form.register('languages')}
                  className="accent-primary size-5"
                />
                {LOCALE_NAMES[locale]}
              </label>
            ))}
          </div>
          {languagesError && <p className="text-danger text-sm">{t('languagesRequired')}</p>}
        </fieldset>
        <FormFooter form={form} saved={saved} savedText={common('saved')}>
          {common('save')}
        </FormFooter>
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
    <Section title={t('hours')}>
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
        <Button onClick={save} disabled={state === 'saving'} className="w-full sm:w-auto">
          {t('saveHours')}
        </Button>
      </div>
    </Section>
  );
}
