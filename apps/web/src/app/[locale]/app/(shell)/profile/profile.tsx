'use client';

import { changePasswordSchema, LOCALES, updateProfileSchema } from '@dowr/shared';
import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LOCALE_NAMES } from '@/components/locale-switcher';
import { PhoneCodeForm } from '@/components/phone-code-form';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Field, FormFooter, useAppForm, useErrorText } from '@/components/ui/form';
import { PageHeader, Section } from '@/components/ui/section';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';

export function Profile({ canAddPhone }: { canAddPhone: boolean }) {
  const t = useTranslations('profile');
  const nav = useTranslations('nav');
  const router = useRouter();
  const { me } = useSession();

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  return (
    <>
      <PageHeader
        title={t('title')}
        back={{ href: '/settings', label: nav('settings') }}
        actions={
          <Button variant="outline" onClick={logout}>
            <LogOut aria-hidden className="size-5 rtl:rotate-180" />
            {t('logout')}
          </Button>
        }
      />
      <div className="space-y-10">
        <DetailsForm />
        {(canAddPhone || me.phone) && <PhoneSection />}
        {me.hasPassword ? <PasswordForm /> : <NoPassword />}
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
    <Section title={t('details')} split>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
        <Field form={form} name="name" label={t('name')} autoComplete="name" />
        <Field form={form} name="locale" label={common('language')}>
          {LOCALES.map((locale) => (
            <option key={locale} value={locale}>
              {LOCALE_NAMES[locale]}
            </option>
          ))}
        </Field>
        <div className="col-span-full space-y-4">
          <FormFooter form={form} saved={saved} savedText={common('saved')}>
            {common('save')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}

/** The number used to log in without a password. */
function PhoneSection() {
  const t = useTranslations('phone');
  const errorText = useErrorText();
  const { me, reload } = useSession();
  const [error, setError] = useState<unknown>(null);

  async function remove() {
    setError(null);
    await api('/me/phone', { method: 'DELETE' }).then(reload, setError);
  }

  return (
    <Section title={t('title')} split>
      {me.phone ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <bdi dir="ltr" className="font-semibold">
            {me.phone}
          </bdi>
          <Button variant="outline" onClick={remove}>
            {t('remove')}
          </Button>
        </div>
      ) : (
        <>
          <p className="text-muted mb-4 max-w-prose">{t('addText')}</p>
          <PhoneCodeForm
            sendTo="/me/phone/code"
            confirmAt="/me/phone"
            sentText={t('sent')}
            action={t('confirm')}
            onDone={reload}
          />
        </>
      )}
      {error !== null && (
        <div className="mt-4">
          <Alert kind="error">{errorText(error)}</Alert>
        </div>
      )}
    </Section>
  );
}

/** Someone who came with Google. The link by email is also how a first password is chosen. */
function NoPassword() {
  const t = useTranslations('profile');
  const { me } = useSession();
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const errorText = useErrorText();

  async function send() {
    setError(null);
    const body = { email: me.email };
    await api('/auth/forgot-password', { method: 'POST', body }).then(
      () => setIsSent(true),
      setError,
    );
  }

  return (
    <Section title={t('password')} split>
      <div className="space-y-4">
        <p className="text-muted max-w-prose">{t('noPassword')}</p>
        {isSent && <Alert kind="success">{t('linkSent')}</Alert>}
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
        {!isSent && (
          <Button variant="outline" onClick={send}>
            {t('choosePassword')}
          </Button>
        )}
      </div>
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
    <Section title={t('password')} split>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="grid gap-x-6 gap-y-5 md:grid-cols-2"
      >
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
        <div className="col-span-full space-y-4">
          <FormFooter form={form} saved={saved} savedText={t('passwordSaved')}>
            {auth('savePassword')}
          </FormFooter>
        </div>
      </form>
    </Section>
  );
}
