'use client';

import { useTranslations } from 'next-intl';
import { PhoneCodeForm } from '@/components/phone-code-form';
import { PageTitle } from '@/components/ui/section';
import { Link, useRouter } from '@/i18n/navigation';

export function PhoneLogin() {
  const t = useTranslations('phone');
  const auth = useTranslations('auth');
  const router = useRouter();
  return (
    <>
      <PageTitle>{t('login')}</PageTitle>
      <p className="text-muted mb-5">{t('loginText')}</p>
      <PhoneCodeForm
        sendTo="/auth/phone/code"
        confirmAt="/auth/phone/login"
        sentText={t('maybeSent')}
        action={auth('login')}
        onDone={(me) => router.replace('/', { locale: me.locale })}
      />
      <Link href="/login" className="text-primary mt-6 inline-block py-2 underline">
        {auth('backToLogin')}
      </Link>
    </>
  );
}
