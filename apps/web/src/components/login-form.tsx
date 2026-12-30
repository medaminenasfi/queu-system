'use client';

import { loginSchema, type Me } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { AuthTitle } from '@/components/auth-frame';
import { GoogleButton, Or } from '@/components/google-button';
import { Alert } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

interface Props {
  /** The admin area, where nobody can sign up. */
  staffOnly?: boolean;
  google?: boolean;
  phone?: boolean;
  googleFailed?: boolean;
}

export function LoginForm({ staffOnly = false, google, phone, googleFailed }: Props) {
  const t = useTranslations('auth');
  const router = useRouter();
  const { form, submit } = useAppForm(loginSchema, { email: '', password: '' }, async (body) => {
    const me = await api<Me>('/auth/login', { method: 'POST', body });
    router.replace('/', { locale: me.locale });
  });

  return (
    <>
      <AuthTitle>{t('login')}</AuthTitle>
      {googleFailed && (
        <div className="mb-5">
          <Alert kind="error">{t('googleFailed')}</Alert>
        </div>
      )}
      {google && (
        <>
          <GoogleButton />
          <Or />
        </>
      )}
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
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
          type="password"
          autoComplete="current-password"
          dir="ltr"
        />
        <FormFooter form={form} className="w-full">
          {t('login')}
        </FormFooter>
      </form>
      {!staffOnly && (
        <div className="mt-5 flex flex-col items-start gap-1">
          {phone && (
            <Link href="/login/phone" className="link py-2">
              {t('phoneLink')}
            </Link>
          )}
          <Link href="/forgot-password" className="link py-2">
            {t('forgotLink')}
          </Link>
          <Link href="/register" className="link py-2">
            {t('registerLink')}
          </Link>
        </div>
      )}
    </>
  );
}
