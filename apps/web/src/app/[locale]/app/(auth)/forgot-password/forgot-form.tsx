'use client';

import { forgotPasswordSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function ForgotForm() {
  const t = useTranslations('auth');
  const { form, submit, saved } = useAppForm(forgotPasswordSchema, { email: '' }, (body) =>
    api('/auth/forgot-password', { method: 'POST', body }),
  );

  return (
    <>
      <PageTitle>{t('forgot')}</PageTitle>
      <p className="text-muted mb-6">{t('forgotText')}</p>
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <Field
          form={form}
          name="email"
          label={t('email')}
          type="email"
          autoComplete="email"
          dir="ltr"
        />
        <FormFooter form={form} saved={saved} savedText={t('forgotSent')}>
          {t('sendLink')}
        </FormFooter>
      </form>
      <Link href="/login" className="text-primary mt-6 inline-block py-2 underline">
        {t('backToLogin')}
      </Link>
    </>
  );
}
