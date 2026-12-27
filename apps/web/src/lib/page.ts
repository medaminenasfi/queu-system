import type { Locale } from '@dowr/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

type TitleKey = keyof (typeof import('../../messages/fr.json'))['titles'];
type Params = { params: Promise<{ locale: string }> };

/** Browser tab title from `titles.<key>`. */
export function pageTitle(key: TitleKey) {
  return async ({ params }: Params): Promise<Metadata> => {
    const { locale } = await params;
    const t = await getTranslations({ locale: locale as Locale, namespace: 'titles' });
    return { title: t(key) };
  };
}

export async function prepareLocale({ params }: Params) {
  setRequestLocale((await params).locale as Locale);
}
