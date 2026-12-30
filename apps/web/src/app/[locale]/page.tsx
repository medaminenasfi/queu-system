import { ArrowRight, BellRing, QrCode } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Line } from '@/components/line';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Plate } from '@/components/ui/plate';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { prepareLocale } from '@/lib/page';
import { HeroTicket } from './hero-ticket';

const BAND = 'mx-auto max-w-6xl px-5 sm:px-8';

export default async function HomePage(props: PageProps<'/[locale]'>) {
  await prepareLocale(props);
  return (
    <>
      <SiteHeader enamel />
      <main>
        <Hero />
        <HowItWorks />
        <Screen />
        <ForWhom />
      </main>
      <SiteFooter />
    </>
  );
}

/** The first screen is a street plate: enamel to the edges, with its thin white line. */
function Hero() {
  const t = useTranslations('home');
  return (
    <section data-inverse className="bg-primary px-2.5 pb-2.5 text-white sm:px-4 sm:pb-4">
      <div className="mx-auto max-w-[96rem] rounded-xl border-2 border-white/90 sm:border-[3px]">
        <div
          className={cn(
            BAND,
            'grid grid-cols-[minmax(0,1fr)] items-center gap-x-12 gap-y-12 pt-12 pb-14 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-20',
          )}
        >
          <div>
            <h1 className="text-display max-w-[17ch]">{t('title')}</h1>
            <p className="text-lead mt-6 max-w-[34rem] text-white/90">{t('description')}</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/register"
                prefetch={false}
                className={buttonVariants({ variant: 'inverse', size: 'lg' })}
              >
                {t('register')}
              </Link>
              <Link
                href="/login"
                prefetch={false}
                className={buttonVariants({ variant: 'inverseOutline', size: 'lg' })}
              >
                {t('login')}
              </Link>
            </div>
          </div>
          <HeroTicket />
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const t = useTranslations('home');
  const ticket = useTranslations('ticket');
  const console = useTranslations('console');
  const steps: { key: 'step1' | 'step2' | 'step3'; picture: ReactNode }[] = [
    {
      key: 'step1',
      picture: (
        <Plate className="p-7">
          <QrCode className="size-24" strokeWidth={1.4} />
        </Plate>
      ),
    },
    {
      key: 'step2',
      picture: (
        <div className="space-y-4">
          <p className="text-lg font-semibold">{ticket('ahead', { count: 3 })}</p>
          <Line ahead={3} code="14" className="text-border-strong justify-center" />
        </div>
      ),
    },
    {
      key: 'step3',
      picture: (
        <div className="flex w-full max-w-60 flex-col items-center gap-5">
          <span className={buttonVariants({ size: 'xl', className: 'px-4 whitespace-nowrap' })}>
            {console('callNext', { code: '14' })}
          </span>
          <Plate tone="called" className="flex items-center gap-3 text-2xl">
            <BellRing className="size-6" />
            14
          </Plate>
        </div>
      ),
    },
  ];
  return (
    <section className="bg-surface py-16 lg:py-24">
      <div className={BAND}>
        <h2 className="text-title">{t('howTitle')}</h2>
        <ol className="mt-9 grid gap-x-6 gap-y-10 md:grid-cols-3 lg:gap-x-8">
          {steps.map(({ key, picture }) => (
            <li key={key} className="flex flex-col">
              <div
                aria-hidden
                className="bg-background grid h-60 place-items-center rounded-xl p-6 text-center"
              >
                {picture}
              </div>
              <h3 className="text-heading font-display mt-5">{t(key)}</h3>
              <p className="text-secondary mt-1.5 max-w-sm">{t(`${key}Text`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The waiting room's TV, drawn like the real one. */
function Screen() {
  const t = useTranslations('home');
  const display = useTranslations('display');
  const counters = [
    { number: 1, code: '12' },
    { number: 2, code: '14', isCalled: true },
    { number: 3, code: '13' },
  ];
  return (
    <section data-inverse className="bg-board py-16 text-white lg:py-24">
      <div
        className={cn(
          BAND,
          'grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
        )}
      >
        <div>
          <h2 className="text-title max-w-[18ch]">{t('tvTitle')}</h2>
          <p className="text-board-muted text-lead mt-4 max-w-lg">{t('tvText')}</p>
        </div>
        <div aria-hidden>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {counters.map(({ number, code, isCalled }) => (
              <div
                key={number}
                className={cn(
                  'rounded-xl px-1 py-5 text-center sm:py-8',
                  isCalled ? 'bg-accent text-accent-foreground' : 'bg-board-raised',
                )}
              >
                <p className="text-sm font-semibold sm:text-xl">{t('counter', { number })}</p>
                <p className="font-display mt-1 text-6xl leading-none font-semibold sm:text-8xl">
                  {code}
                </p>
              </div>
            ))}
          </div>
          <p className="text-board-muted mt-5 flex items-baseline gap-4 text-lg sm:text-xl">
            {display('next')}
            {['15', '16', '17'].map((code) => (
              <span key={code} className="font-display text-2xl font-semibold text-white">
                {code}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}

function ForWhom() {
  const t = useTranslations('home');
  return (
    <section className="py-16 lg:py-24">
      <div
        className={cn(BAND, 'grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]')}
      >
        <div>
          <h2 className="text-muted font-sans text-lg">{t('forTitle')}</h2>
          <p className="text-title font-display mt-3 max-w-[24ch] font-semibold text-balance">
            {t('forText')}
          </p>
        </div>
        <div className="flex flex-col items-start justify-end gap-7">
          <p className="text-secondary text-lead">{t('noPhone')}</p>
          <div className="flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/register" prefetch={false} className={buttonVariants({ size: 'lg' })}>
              {t('start')}
            </Link>
            <Link href="/pricing" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
              {t('seePricing')}
              <ArrowRight aria-hidden className="size-5 rtl:rotate-180" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
