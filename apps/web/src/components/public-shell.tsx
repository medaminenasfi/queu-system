import type { PublicBusiness } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { LocaleSwitcher } from './locale-switcher';

/** The business's colour replaces Dowr's green. The API only accepts readable ones. */
export function brandStyle({ color }: PublicBusiness): CSSProperties | undefined {
  if (!color) return undefined;
  const hover = `color-mix(in srgb, ${color} 82%, black)`;
  return { '--primary': color, '--primary-hover': hover } as CSSProperties;
}

/** Every page a customer sees at a business. */
export function PublicShell({
  business,
  children,
}: {
  business: PublicBusiness;
  children: ReactNode;
}) {
  const t = useTranslations('footer');
  return (
    <main
      style={brandStyle(business)}
      className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-4 pb-6"
    >
      <header className="mb-6 flex min-h-11 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* Resized by the API already */}
          {business.logoUrl && (
            <img src={business.logoUrl} alt="" className="max-h-11 max-w-24 rounded-md" />
          )}
          <p className="truncate text-lg font-semibold">{business.name}</p>
        </div>
        <LocaleSwitcher locales={business.languages} />
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
      <footer className="text-muted mt-8 flex justify-center gap-6 text-sm">
        {business.branding && (
          <Link href="/" prefetch={false} className="py-2">
            {t('by')}
          </Link>
        )}
        <Link href="/privacy" prefetch={false} className="py-2">
          {t('privacy')}
        </Link>
      </footer>
    </main>
  );
}
