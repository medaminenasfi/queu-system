'use client';

import { type Me, phoneCodeSchema, phoneLoginSchema } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FormFooter, useAppForm } from '@/components/ui/form';
import { api } from '@/lib/api';

interface Props {
  /** Where to ask for a code, and where to send it back. */
  sendTo: string;
  confirmAt: string;
  sentText: string;
  action: string;
  onDone: (me: Me) => void;
}

/** A phone number, then the code received by SMS. */
export function PhoneCodeForm({ sendTo, ...props }: Props) {
  const t = useTranslations('phone');
  const [phone, setPhone] = useState<string | null>(null);
  const { form, submit } = useAppForm(phoneCodeSchema, { phone: '' }, async (body) => {
    await api(sendTo, { method: 'POST', body });
    setPhone(body.phone);
  });

  if (phone) return <CodeForm phone={phone} onBack={() => setPhone(null)} {...props} />;
  return (
    <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
      <Field form={form} name="phone" label={t('number')} type="tel" autoComplete="tel" dir="ltr" />
      <FormFooter form={form}>{t('send')}</FormFooter>
    </form>
  );
}

function CodeForm({
  phone,
  confirmAt,
  sentText,
  action,
  onDone,
  onBack,
}: Omit<Props, 'sendTo'> & { phone: string; onBack: () => void }) {
  const t = useTranslations('phone');
  const { form, submit } = useAppForm(phoneLoginSchema, { phone, code: '' }, async (body) =>
    onDone(await api<Me>(confirmAt, { method: 'POST', body })),
  );
  return (
    <form method="post" onSubmit={submit} noValidate className="max-w-md space-y-5">
      <p>{sentText}</p>
      <bdi dir="ltr" className="block text-lg font-semibold">
        {phone}
      </bdi>
      <Field
        form={form}
        name="code"
        label={t('code')}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        dir="ltr"
      />
      <div className="flex flex-wrap gap-3">
        <FormFooter form={form}>{action}</FormFooter>
        <Button variant="outline" onClick={onBack} className="w-full sm:w-auto">
          {t('change')}
        </Button>
      </div>
    </form>
  );
}
