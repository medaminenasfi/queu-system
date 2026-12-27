'use client';

import { type Locale, LOCALES } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';

export const LOCALE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  ar: 'العربية',
  en: 'English',
};

/** `locales`: the languages a business offers its customers. */
export function LocaleSwitcher({ locales = LOCALES }: { locales?: readonly Locale[] }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  // A visitor may already be reading in another language
  const offered = LOCALES.filter((item) => item === locale || locales.includes(item));
  if (offered.length < 2) return null;

  return (
    <select
      aria-label={t('language')}
      value={locale}
      onChange={(event) =>
        router.replace(pathname + window.location.search, { locale: event.target.value as Locale })
      }
      className="border-border bg-surface h-11 rounded-lg border px-3"
    >
      {offered.map((item) => (
        <option key={item} value={item} lang={item}>
          {LOCALE_NAMES[item]}
        </option>
      ))}
    </select>
  );
}
