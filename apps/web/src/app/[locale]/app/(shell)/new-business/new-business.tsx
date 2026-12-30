'use client';

import { type BusinessDetails, createBusinessSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useSession } from '@/components/session-provider';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { PageHeader, Panel } from '@/components/ui/section';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function NewBusiness() {
  const t = useTranslations('business');
  const router = useRouter();
  const { reload, select } = useSession();
  const defaults = { name: '', language: useLocale() };
  const { form, submit } = useAppForm(createBusinessSchema, defaults, async (body) => {
    const business = await api<BusinessDetails>('/businesses', { method: 'POST', body });
    select(business.id);
    reload();
    router.replace('/');
  });

  return (
    <div className="mx-auto max-w-md md:pt-8">
      <PageHeader title={t('createTitle')} />
      <Panel>
        <form method="post" onSubmit={submit} noValidate className="space-y-5">
          <Field form={form} name="name" label={t('name')} autoComplete="organization" />
          <FormFooter form={form} className="w-full">
            {t('create')}
          </FormFooter>
        </form>
      </Panel>
    </div>
  );
}
