import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { SiteHeader } from './site-header';
import { Plate } from './ui/plate';

/** Every page before the login: the form, and on wide screens what it opens. */
export function AuthFrame({ children }: { children: ReactNode }) {
  const t = useTranslations('home');
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={false} />
      <div className="flex flex-1">
        <main className="flex flex-1 justify-center px-5 py-10 sm:px-8 sm:py-16">
          <div className="w-full max-w-md">{children}</div>
        </main>
        <aside data-inverse className="bg-primary hidden w-[44%] max-w-3xl p-4 text-white lg:block">
          <div className="flex h-full flex-col justify-between gap-12 rounded-xl border-[3px] border-white/90 p-10 xl:p-14">
            <div aria-hidden className="flex items-center gap-4 text-6xl xl:text-7xl">
              <span className="opacity-45">
                <Plate>12</Plate>
              </span>
              <Plate>13</Plate>
              <Plate tone="called">14</Plate>
            </div>
            <div>
              <p className="text-title font-display max-w-[20ch] font-semibold text-balance">
                {t('title')}
              </p>
              <p className="mt-4 max-w-md text-white/90">{t('description')}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function AuthTitle({ children, text }: { children: ReactNode; text?: ReactNode }) {
  return (
    <div className="mb-7">
      <h1 className="text-title">{children}</h1>
      {text && <p className="text-secondary mt-2">{text}</p>}
    </div>
  );
}
