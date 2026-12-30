import { getTranslations } from 'next-intl/server';
import { PlanFeatures, ProPrice } from '@/components/plan-features';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { pageTitle, prepareLocale } from '@/lib/page';
import { siteConfig } from '@/lib/site-config';

export const generateMetadata = pageTitle('pricing');

export default async function PricingPage(props: PageProps<'/[locale]/pricing'>) {
  await prepareLocale(props);
  const t = await getTranslations('plans');
  const home = await getTranslations('home');
  const config = await siteConfig();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-20 sm:px-8 lg:pt-20 lg:pb-28">
        <h1 className="text-display">{t('title')}</h1>
        <p className="text-secondary text-lead mt-4 max-w-xl">{t('intro')}</p>
        <div className="mt-10 grid items-stretch gap-6 lg:mt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
          <section className="border-border bg-surface flex flex-col rounded-xl border p-6 sm:p-8">
            <h2 className="text-heading">{t('FREE')}</h2>
            <p className="font-display mt-2 text-4xl leading-tight font-semibold">
              {t('freePrice')}
            </p>
            <div className="mt-7 mb-8">
              <PlanFeatures plan="FREE" config={config} />
            </div>
            <Link
              href="/register"
              prefetch={false}
              className={buttonVariants({ variant: 'outline', size: 'lg', className: 'mt-auto' })}
            >
              {home('start')}
            </Link>
          </section>
          <section className="border-primary bg-surface flex flex-col overflow-hidden rounded-xl border">
            <div data-inverse className="bg-primary p-2 text-white">
              <div className="flex flex-col gap-x-8 gap-y-5 rounded-md border-2 border-white/90 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <h2 className="text-heading">{t('PRO')}</h2>
                  <div className="mt-2">
                    <ProPrice price={config.proPrice} />
                  </div>
                </div>
                <Link
                  href="/register"
                  prefetch={false}
                  className={buttonVariants({ variant: 'inverse', size: 'lg' })}
                >
                  {home('register')}
                </Link>
              </div>
            </div>
            <div className="p-6 sm:p-8">
              <PlanFeatures plan="PRO" config={config} columns />
            </div>
            <p className="text-muted border-border-subtle mt-auto border-t px-6 py-5 text-sm sm:px-8">
              {t('noStop')}
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
