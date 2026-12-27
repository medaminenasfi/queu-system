import { DEFAULT_LOCALE, isLocale, type Locale } from '@dowr/shared';

/** The visitor's preferred language, among those the business offers. */
export function pickLocale(acceptLanguage: string | null, offered: Locale[]): Locale {
  const wanted = (acceptLanguage ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...options] = part.trim().split(';');
      const quality = options.find((option) => option.trim().startsWith('q='));
      return {
        language: tag.toLowerCase().split('-')[0],
        quality: quality ? Number(quality.split('=')[1]) : 1,
      };
    })
    .sort((a, b) => b.quality - a.quality);
  for (const { language } of wanted) {
    if (isLocale(language) && offered.includes(language)) return language;
  }
  return offered[0] ?? DEFAULT_LOCALE;
}
