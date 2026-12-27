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
      <main className="mx-auto max-w-5xl px-5 pt-12 pb-20">
        <h1 className="text-4xl font-semibold text-balance">{t('title')}</h1>
        <p className="text-muted mt-4 max-w-xl text-lg">{t('intro')}</p>
        <div className="mt-10 grid items-start gap-6 md:grid-cols-2">
          <section className="border-border bg-surface rounded-xl border p-6">
            <h2 className="text-xl font-semibold">{t('FREE')}</h2>
            <p className="mt-3 mb-6 text-2xl font-semibold">{t('freePrice')}</p>
            <PlanFeatures plan="FREE" config={config} />
          </section>
          <section className="border-primary bg-surface rounded-xl border-2 p-6">
            <h2 className="text-xl font-semibold">{t('PRO')}</h2>
            <div className="mt-3 mb-6">
              <ProPrice price={config.proPrice} />
            </div>
            <PlanFeatures plan="PRO" config={config} />
          </section>
        </div>
        <p className="text-muted mt-6 max-w-prose">{t('noStop')}</p>
        <Link
          href="/register"
          prefetch={false}
          className={buttonVariants({ className: 'mt-8 w-full sm:w-auto' })}
        >
          {home('start')}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
