'use client';

import { type Me, resetPasswordSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { AuthTitle } from '@/components/auth-frame';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { Link, useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';

const schema = resetPasswordSchema.pick({ password: true });

export function ResetForm() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { form, submit } = useAppForm(schema, { password: '' }, async ({ password }) => {
    // The token is after `#`, which browsers never send to a server
    const token = window.location.hash.slice(1);
    if (!token) throw new ApiError(400, 'LINK_EXPIRED');
    const me = await api<Me>('/auth/reset-password', { method: 'POST', body: { token, password } });
    router.replace('/', { locale: me.locale });
  });

  return (
    <>
      <AuthTitle>{t('reset')}</AuthTitle>
      <form method="post" onSubmit={submit} noValidate className="space-y-5">
        <Field
          form={form}
          name="password"
          label={t('newPassword')}
          hint={t('passwordHint')}
          type="password"
          autoComplete="new-password"
          dir="ltr"
        />
        <FormFooter form={form} className="w-full">
          {t('savePassword')}
        </FormFooter>
      </form>
      <Link href="/forgot-password" className="link mt-5 inline-block py-2">
        {t('newLink')}
      </Link>
    </>
  );
}
