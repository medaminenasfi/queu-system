'use client';

import { registerSchema } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { AuthTitle } from '@/components/auth-frame';
import { GoogleButton, Or } from '@/components/google-button';
import { LegalLink } from '@/components/legal-link';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function RegisterForm({ google }: { google: boolean }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const defaults = { name: '', email: '', password: '', locale: useLocale() };
  const { form, submit } = useAppForm(registerSchema, defaults, async (body) => {
    await api('/auth/register', { method: 'POST', body });
    router.replace('/');
  });

  return (
    <>
      <AuthTitle>{t('register')}</AuthTitle>
      {google && (
        <>
          <GoogleButton />
          <Or />
        </>
      )}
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
        <p className="text-muted text-sm">
          {t.rich('legal', {
            terms: (text) => <LegalLink href="/terms">{text}</LegalLink>,
            privacy: (text) => <LegalLink href="/privacy">{text}</LegalLink>,
          })}
        </p>
        <FormFooter form={form} className="w-full">
          {t('register')}
        </FormFooter>
      </form>
      <Link href="/login" className="link mt-5 inline-block py-2">
        {t('loginLink')}
      </Link>
    </>
  );
}
