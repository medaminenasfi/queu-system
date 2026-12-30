import type { PublicBusiness } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { brandStyle } from '@/lib/brand';
import { cn } from '@/lib/cn';
import { LocaleSwitcher } from './locale-switcher';

const COLUMN = 'mx-auto w-full max-w-lg px-5';

/** Every page a customer sees at a business: its name and its colour, then a band and a body. */
export function PublicShell({
  business,
  children,
}: {
  business: PublicBusiness;
  children: ReactNode;
}) {
  const t = useTranslations('footer');
  return (
    <div data-brand style={brandStyle(business)} className="flex min-h-dvh flex-col">
      <header data-inverse className="bg-primary text-white">
        <div className={cn(COLUMN, 'flex min-h-18 items-center justify-between gap-3 py-3')}>
          <div className="flex min-w-0 items-center gap-3">
            {/* Resized by the API already */}
            {business.logoUrl && (
              <img
                src={business.logoUrl}
                alt=""
                className="max-h-11 max-w-24 rounded-md bg-white p-1"
              />
            )}
            <p className="truncate text-lg font-semibold">{business.name}</p>
          </div>
          <LocaleSwitcher locales={business.languages} inverse />
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
      <footer
        className={cn(COLUMN, 'text-muted flex flex-wrap justify-center gap-x-6 pt-4 pb-6 text-sm')}
      >
        {business.branding && (
          <Link href="/" prefetch={false} className={FOOTER_LINK}>
            {t('by')}
          </Link>
        )}
        <Link href="/privacy" prefetch={false} className={FOOTER_LINK}>
          {t('privacy')}
        </Link>
      </footer>
    </div>
  );
}

const FOOTER_LINK = 'flex min-h-11 items-center underline-offset-4 hover:underline';

/** Continues the coloured header: the one thing this page says. */
export function PublicBand({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div data-inverse className="bg-primary text-white">
      <div className={cn(COLUMN, 'pt-3 pb-8', className)}>{children}</div>
    </div>
  );
}

export function PublicBody({ children }: { children: ReactNode }) {
  return <div className={cn(COLUMN, 'flex flex-1 flex-col py-6')}>{children}</div>;
}
