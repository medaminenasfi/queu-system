import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import type { Locale } from '@dowr/shared';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default function HomePage({ params }: PageProps<'/[locale]'>) {
  const { locale } = use(params);
  setRequestLocale(locale as Locale);
  const t = useTranslations('home');

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-5xl px-5 pt-12 pb-20 sm:pt-20">
        <h1 className="max-w-2xl text-4xl leading-tight font-semibold text-balance sm:text-5xl sm:leading-tight">
          {t('title')}
        </h1>
        <p className="text-muted mt-5 max-w-xl text-lg leading-relaxed">{t('description')}</p>
        <p className="border-accent mt-8 border-s-4 ps-4 font-medium">{t('status')}</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Link href="/register" prefetch={false} className={buttonVariants()}>
            {t('register')}
          </Link>
          <Link href="/login" prefetch={false} className={buttonVariants({ variant: 'outline' })}>
            {t('login')}
          </Link>
        </div>
      </main>
    </>
  );
}
