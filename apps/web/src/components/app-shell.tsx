'use client';

import type { Role } from '@dowr/shared';
import { House, ListOrdered, Megaphone, QrCode, Settings } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useSession } from './session-provider';

const ITEMS = [
  { href: '/', key: 'home', icon: House, roles: ['OWNER', 'MANAGER', 'STAFF'] },
  { href: '/console', key: 'console', icon: Megaphone, roles: ['OWNER', 'MANAGER', 'STAFF'] },
  { href: '/queues', key: 'queues', icon: ListOrdered, roles: ['OWNER', 'MANAGER'] },
  { href: '/entry-points', key: 'entryPoints', icon: QrCode, roles: ['OWNER', 'MANAGER'] },
  { href: '/settings', key: 'settings', icon: Settings, roles: null },
] as const satisfies { href: string; key: string; icon: unknown; roles: readonly Role[] | null }[];

/** Reached through the settings page: a phone has no room for more buttons. */
const SETTINGS_PAGES = ['/business', '/subscription', '/feedback', '/team', '/profile'];

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { me, current, select } = useSession();
  const items = ITEMS.filter(
    ({ roles }) => !roles || (current && (roles as readonly Role[]).includes(current.role)),
  );

  const isHere = (href: string) =>
    href === '/'
      ? pathname === '/'
      : pathname.startsWith(href) ||
        (href === '/settings' && SETTINGS_PAGES.some((page) => pathname.startsWith(page)));

  return (
    <div className="pb-20 sm:pb-0">
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="text-primary text-2xl font-bold">
            Dowr
          </Link>
          {me.memberships.length > 1 ? (
            <select
              aria-label={t('switchBusiness')}
              value={current?.business.id}
              onChange={(event) => select(event.target.value)}
              className="border-border bg-surface h-11 min-w-0 rounded-lg border px-3"
            >
              {me.memberships.map(({ business }) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="truncate font-medium">{current?.business.name}</span>
          )}
        </div>
      </header>
      {/* Bottom bar on phones, tabs under the header on larger screens */}
      <nav
        aria-label={t('label')}
        className="border-border bg-surface fixed inset-x-0 bottom-0 z-10 border-t sm:static sm:border-t-0 sm:border-b"
      >
        <ul className="mx-auto flex max-w-5xl sm:px-3">
          {items.map(({ href, key, icon: Icon }) => (
            <li key={key} className="flex-1 sm:flex-none">
              <Link
                href={href}
                aria-current={isHere(href) ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 text-xs sm:min-h-12 sm:flex-row sm:gap-2 sm:px-3 sm:text-base',
                  isHere(href) ? 'text-primary font-semibold' : 'text-muted',
                )}
              >
                <Icon aria-hidden className="size-5" />
                {t(key)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <main className="mx-auto max-w-5xl px-5 py-8">{children}</main>
    </div>
  );
}
