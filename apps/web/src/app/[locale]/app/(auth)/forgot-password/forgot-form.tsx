'use client';

import { forgotPasswordSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { AuthTitle } from '@/components/auth-frame';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function ForgotForm() {
  const t = useTranslations('auth');
  const { form, submit, saved } = useAppForm(forgotPasswordSchema, { email: '' }, (body) =>
    api('/auth/forgot-password', { method: 'POST', body }),
  );

  return (
    <>
      <AuthTitle text={t('forgotText')}>{t('forgot')}</AuthTitle>
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <Field
          form={form}
          name="email"
          label={t('email')}
          type="email"
          autoComplete="email"
          dir="ltr"
        />
        <FormFooter form={form} saved={saved} savedText={t('forgotSent')} className="w-full">
          {t('sendLink')}
        </FormFooter>
      </form>
      <Link href="/login" className="link mt-5 inline-block py-2">
        {t('backToLogin')}
      </Link>
    </>
  );
}
