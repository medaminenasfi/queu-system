'use client';

import { joinSchema, localize, type PublicQueue } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { LegalLink } from '@/components/legal-link';
import { Notice } from '@/components/ui/feedback';
import { Field, FieldError, FormFooter, useAppForm } from '@/components/ui/form';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api';
import { unlockSound } from '@/lib/chime';
import { currentPosition } from '@/lib/position';

export function JoinForm({ queue }: { queue: PublicQueue }) {
  const t = useTranslations('join');
  const validation = useTranslations('validation');
  const locale = useLocale();
  const router = useRouter();
  const { services, persons } = queue;
  const { form, submit } = useAppForm(
    joinSchema,
    {
      serviceId: services.length === 1 ? services[0]!.id : null,
      preferredCounterId: '',
      customerName: '',
      phone: '',
      answer: '',
      locale,
    },
    async (values) => {
      const location = queue.needsLocation ? await currentPosition() : null;
      const { publicToken } = await api<{ publicToken: string }>(`/public/queue/${queue.id}/join`, {
        method: 'POST',
        body: { ...values, location },
      });
      router.replace(`/ticket/${publicToken}`);
    },
  );
  const serviceError = form.formState.errors.serviceId;

  return (
    <form
      method="post"
      noValidate
      className="space-y-6"
      onSubmit={(event) => {
        // This tap is what allows the ticket page to ring later
        void unlockSound();
        void submit(event);
      }}
    >
      {services.length > 1 && (
        <fieldset aria-invalid={Boolean(serviceError)}>
          <legend className="mb-2 font-semibold">{t('service')}</legend>
          <div className="space-y-2">
            {services.map((service) => (
              <label
                key={service.id}
                className="border-border-strong bg-surface hover:border-primary has-checked:border-primary has-checked:bg-primary-soft has-checked:ring-primary flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border px-4 py-2 transition-colors has-checked:font-semibold has-checked:ring-1"
              >
                <input
                  type="radio"
                  value={service.id}
                  {...form.register('serviceId')}
                  className="size-5 shrink-0"
                />
                <span className="flex-1">{localize(service.name, locale)}</span>
              </label>
            ))}
          </div>
          {serviceError && <FieldError role="alert">{validation('required')}</FieldError>}
        </fieldset>
      )}
      {persons.length > 0 && (
        <Field form={form} name="preferredCounterId" label={t('person')}>
          <option value="">{t('anyone')}</option>
          {persons.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </Field>
      )}
      <Field form={form} name="customerName" label={t('name')} autoComplete="name" />
      <Field
        form={form}
        name="phone"
        label={t(queue.phoneRequired ? 'phoneRequired' : 'phone')}
        hint={t(
          queue.messages === 'WHATSAPP'
            ? 'phoneWhatsapp'
            : queue.messages
              ? 'phoneSms'
              : 'phoneHint',
        )}
        type="tel"
        autoComplete="tel"
        dir="ltr"
      />
      {queue.question && (
        <Field
          form={form}
          name="answer"
          label={localize(queue.question, locale)}
          hint={t('answer')}
        />
      )}
      {queue.needsLocation && <Notice tone="info">{t('location')}</Notice>}
      <FormFooter form={form} className="min-h-14 w-full text-lg">
        {t('submit')}
      </FormFooter>
      <p className="text-muted text-sm">
        {t('privacy')} <LegalLink href="/privacy">{t('privacyLink')}</LegalLink>
      </p>
    </form>
  );
}
