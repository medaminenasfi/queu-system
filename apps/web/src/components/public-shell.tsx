import type { PublicBusiness } from '@dowr/shared';
import type { ReactNode } from 'react';
import { LocaleSwitcher } from './locale-switcher';

/** Every page a customer sees at a business. */
export function PublicShell({
  business,
  children,
}: {
  business: PublicBusiness;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-4 pb-10">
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
      {children}
    </main>
  );
}
