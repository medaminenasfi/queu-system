'use client';

import { useTranslations } from 'next-intl';
import { AuthTitle } from '@/components/auth-frame';
import { PhoneCodeForm } from '@/components/phone-code-form';
import { Link, useRouter } from '@/i18n/navigation';

export function PhoneLogin() {
  const t = useTranslations('phone');
  const auth = useTranslations('auth');
  const router = useRouter();
  return (
    <>
      <AuthTitle text={t('loginText')}>{t('login')}</AuthTitle>
      <PhoneCodeForm
        sendTo="/auth/phone/code"
        confirmAt="/auth/phone/login"
        sentText={t('maybeSent')}
        action={auth('login')}
        onDone={(me) => router.replace('/', { locale: me.locale })}
      />
      <Link href="/login" className="link mt-5 inline-block py-2">
        {auth('backToLogin')}
      </Link>
    </>
  );
}
