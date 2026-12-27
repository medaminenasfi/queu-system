'use client';

import { registerSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { PageTitle } from '@/components/ui/section';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function RegisterForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const defaults = { name: '', email: '', password: '', locale: useLocale() };
  const { form, submit } = useAppForm(registerSchema, defaults, async (body) => {
    await api('/auth/register', { method: 'POST', body });
    router.replace('/');
  });

  return (
    <>
      <PageTitle>{t('register')}</PageTitle>
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <Field form={form} name="name" label={t('name')} autoComplete="name" />
        <Field
          form={form}
          name="email"
          label={t('email')}
          type="email"
          autoComplete="email"
          dir="ltr"
        />
        <Field
          form={form}
          name="password"
          label={t('password')}
          hint={t('passwordHint')}
          type="password"
          autoComplete="new-password"
          dir="ltr"
        />
        <FormFooter form={form}>{t('register')}</FormFooter>
      </form>
      <Link href="/login" className="text-primary mt-6 inline-block py-2 underline">
        {t('loginLink')}
      </Link>
    </>
  );
}
