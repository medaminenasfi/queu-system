import { useTranslations } from 'next-intl';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { prepareLocale } from '@/lib/page';

const STEPS = ['step1', 'step2', 'step3'] as const;

export default async function HomePage(props: PageProps<'/[locale]'>) {
  await prepareLocale(props);
  return (
    <>
      <SiteHeader />
      <Home />
      <SiteFooter />
    </>
  );
}

function Home() {
  const t = useTranslations('home');
  return (
    <main className="mx-auto max-w-5xl px-5 pt-12 pb-20 sm:pt-20">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_20rem]">
        <div>
          <h1 className="max-w-2xl text-4xl leading-tight font-semibold text-balance sm:text-5xl sm:leading-tight">
            {t('title')}
          </h1>
          <p className="text-muted mt-5 max-w-xl text-lg leading-relaxed">{t('description')}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/register" prefetch={false} className={buttonVariants()}>
              {t('register')}
            </Link>
            <Link href="/login" prefetch={false} className={buttonVariants({ variant: 'outline' })}>
              {t('login')}
            </Link>
          </div>
        </div>
        <SampleTicket />
      </div>

      <section className="mt-20">
        <h2 className="text-2xl font-semibold">{t('howTitle')}</h2>
        <ol className="mt-6 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step} className="border-primary border-t-2 pt-4">
              <h3 className="text-lg font-semibold">
                <span className="text-primary">{index + 1}.</span> {t(step)}
              </h3>
              <p className="text-muted mt-1.5 leading-relaxed">{t(`${step}Text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16 max-w-2xl">
        <h2 className="text-2xl font-semibold">{t('forTitle')}</h2>
        <p className="mt-4 text-lg leading-relaxed">{t('forText')}</p>
        <p className="border-accent mt-6 border-s-4 ps-4 leading-relaxed">{t('noPhone')}</p>
        <Link
          href="/pricing"
          className={buttonVariants({ variant: 'outline', className: 'mt-8 w-full sm:w-auto' })}
        >
          {t('seePricing')}
        </Link>
      </section>
    </main>
  );
}

/** What a customer sees while waiting. An illustration, so screen readers skip it. */
function SampleTicket() {
  const t = useTranslations('ticket');
  return (
    <div
      aria-hidden
      className="ticket-card bg-surface w-full max-w-xs justify-self-center rounded-2xl text-center"
    >
      <div className="px-6 pt-7 pb-5">
        <p className="text-muted">{t('yourNumber')}</p>
        <p className="text-primary text-8xl leading-none font-bold tabular-nums">14</p>
      </div>
      <div className="px-6 pt-6 pb-7">
        <p className="text-xl font-semibold">{t('ahead', { count: 3 })}</p>
        <div className="mt-4 flex items-center justify-center gap-2">
          {[1, 2, 3].map((dot) => (
            <span key={dot} className="bg-border size-3 rounded-full" />
          ))}
          <span className="bg-accent size-5 rounded-full" />
        </div>
      </div>
    </div>
  );
}
