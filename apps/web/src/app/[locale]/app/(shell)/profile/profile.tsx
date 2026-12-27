'use client';

import { changePasswordSchema, LOCALES, updateProfileSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { PageTitle, Section } from '@/components/ui/section';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function Profile() {
  const t = useTranslations('profile');
  const router = useRouter();

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  return (
    <>
      <PageTitle>{t('title')}</PageTitle>
      <div className="space-y-6">
        <DetailsForm />
        <PasswordForm />
        <Button variant="outline" onClick={logout} className="w-full sm:w-auto">
          {t('logout')}
        </Button>
      </div>
    </>
  );
}

const detailsSchema = updateProfileSchema.required();

function DetailsForm() {
  const t = useTranslations('profile');
  const common = useTranslations('common');
  const router = useRouter();
  const { me, reload } = useSession();
  const defaults = { name: me.name, locale: me.locale };
  const { form, submit, saved } = useAppForm(detailsSchema, defaults, async (body) => {
    await api('/me', { method: 'PATCH', body });
    reload();
    router.replace('/profile', { locale: body.locale });
  });

  return (
    <Section title={t('details')}>
      <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
        <Field form={form} name="name" label={t('name')} autoComplete="name" />
        <Field form={form} name="locale" label={common('language')}>
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {LOCALE_NAMES[locale]}
            </option>
          ))}
        </Field>
        <FormFooter form={form} saved={saved} savedText={common('saved')}>
          {common('save')}
        </FormFooter>
      </form>
    </Section>
  );
}

function PasswordForm() {
  const t = useTranslations('profile');
  const auth = useTranslations('auth');
  const defaults = { currentPassword: '', password: '' };
  const { form, submit, saved } = useAppForm(changePasswordSchema, defaults, async (body) => {
    await api('/me/password', { method: 'POST', body });
    form.reset();
  });

  return (
    <Section title={t('password')}>
      <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
        <Field
          form={form}
          name="currentPassword"
          label={t('currentPassword')}
          type="password"
          autoComplete="current-password"
          dir="ltr"
        />
        <Field
          form={form}
          name="password"
          label={auth('newPassword')}
          hint={auth('passwordHint')}
          type="password"
          autoComplete="new-password"
          dir="ltr"
        />
        <FormFooter form={form} saved={saved} savedText={t('passwordSaved')}>
          {auth('savePassword')}
        </FormFooter>
      </form>
    </Section>
  );
}
