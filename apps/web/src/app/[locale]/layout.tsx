import { directionOf } from '@dowr/shared';
import type { Metadata } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Barlow_Semi_Condensed, IBM_Plex_Sans_Arabic } from 'next/font/google';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import '../globals.css';

// One family for Latin and Arabic, so the three languages look alike. Browsers only download the
// alphabets a page uses: Latin is announced early because every page has it
const plex = IBM_Plex_Sans_Arabic({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-plex',
});
// Titles and numbers. Drawn after road signs and number plates
const barlow = Barlow_Semi_Condensed({
  subsets: ['latin'],
  weight: '600',
  variable: '--font-barlow',
  // The automatic one contains Arabic letters, and would be used before Plex
  adjustFontFallback: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'home' });
  return { title: { default: 'Dowr', template: '%s · Dowr' }, description: t('description') };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={directionOf(locale)} className={`${plex.variable} ${barlow.variable}`}>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
