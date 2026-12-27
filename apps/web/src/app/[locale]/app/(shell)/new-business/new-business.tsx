'use client';

import { type BusinessDetails, createBusinessSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useSession } from '@/components/session-provider';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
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
    <div className="max-w-md">
      <PageTitle>{t('createTitle')}</PageTitle>
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <Field form={form} name="name" label={t('name')} autoComplete="organization" />
        <FormFooter form={form}>{t('create')}</FormFooter>
      </form>
    </div>
  );
}
