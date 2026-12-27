'use client';

import { DEFAULT_LOCALE, type Locale, LOCALES } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { LOCALE_NAMES } from './locale-switcher';
import { Field } from './ui/form';

/** One text, written in each language the business offers. */
export function LocalizedFields<In extends FieldValues, Out>({
  form,
  name,
  label,
  hint,
  languages,
  ...props
}: {
  form: UseFormReturn<In, unknown, Out>;
  name: Path<In>;
  label: string;
  hint?: string;
  languages: Locale[];
  multiline?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations('validation');
  const shown = LOCALES.filter((locale) => languages.includes(locale));
  const list = shown.length > 0 ? shown : [DEFAULT_LOCALE];
  // "Write it in at least one language" belongs to the group, not to one input
  const error = form.getFieldState(name, form.formState).error;
  const message = typeof error?.message === 'string' ? error.message : error?.root?.message;
  return (
    <div className="space-y-3">
      {list.map((locale, index) => (
        <Field
          key={locale}
          form={form}
          name={`${name}.${locale}` as Path<In>}
          label={list.length > 1 ? `${label} · ${LOCALE_NAMES[locale]}` : label}
          hint={index === list.length - 1 ? hint : undefined}
          lang={locale}
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          {...props}
        />
      ))}
      {message && (
        <p role="alert" className="text-danger text-sm">
          {t.has(message as 'required') ? t(message as 'required') : t('invalid')}
        </p>
      )}
    </div>
  );
}
