'use client';

import { type Locale, LOCALES } from '@dowr/shared';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export const LOCALE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  ar: 'العربية',
  en: 'English',
};

/** `locales`: the languages a business offers its customers. */
export function LocaleSwitcher({
  locales = LOCALES,
  inverse = false,
}: {
  locales?: readonly Locale[];
  /** On enamel. */
  inverse?: boolean;
}) {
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
      className={cn('control w-auto shrink-0', inverse && 'control-inverse')}
    >
      {offered.map((item) => (
        <option key={item} value={item} lang={item}>
          {LOCALE_NAMES[item]}
        </option>
      ))}
    </select>
  );
}
