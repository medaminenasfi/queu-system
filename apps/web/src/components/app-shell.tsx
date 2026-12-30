'use client';

import type { Role } from '@dowr/shared';
import {
  CreditCard,
  House,
  ListOrdered,
  type LucideIcon,
  MapPin,
  Megaphone,
  MessageSquare,
  QrCode,
  Settings,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useSession } from './session-provider';
import { Logo } from './ui/plate';

type Item = {
  href: string;
  key: keyof (typeof import('../../messages/fr.json'))['nav'];
  icon: LucideIcon;
  /** Null: everyone, even without a business. */
  roles: readonly Role[] | null;
};

const MAIN: readonly Item[] = [
  { href: '/', key: 'home', icon: House, roles: ['OWNER', 'MANAGER', 'STAFF'] },
  { href: '/console', key: 'console', icon: Megaphone, roles: ['OWNER', 'MANAGER', 'STAFF'] },
  { href: '/queues', key: 'queues', icon: ListOrdered, roles: ['OWNER', 'MANAGER'] },
  { href: '/entry-points', key: 'entryPoints', icon: QrCode, roles: ['OWNER', 'MANAGER'] },
];
const SETTINGS: Item = { href: '/settings', key: 'settings', icon: Settings, roles: null };

/** Always in the sidebar. Smaller screens have no room: there, the settings page lists them. */
export const SETTINGS_PAGES = [
  { href: '/business', key: 'business', icon: Store, roles: ['OWNER'] },
  { href: '/branches', key: 'branches', icon: MapPin, roles: ['OWNER'] },
  { href: '/subscription', key: 'subscription', icon: CreditCard, roles: ['OWNER'] },
  { href: '/feedback', key: 'feedback', icon: MessageSquare, roles: ['OWNER', 'MANAGER'] },
  { href: '/team', key: 'team', icon: Users, roles: ['OWNER'] },
  { href: '/profile', key: 'profile', icon: UserRound, roles: null },
] as const satisfies readonly Item[];

export const isAllowed = ({ roles }: Pick<Item, 'roles'>, role: Role | undefined) =>
  !roles || (role !== undefined && roles.includes(role));

export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { current } = useSession();
  const allowed = (item: Item) => isAllowed(item, current?.role);
  const main = MAIN.filter(allowed);

  const isAt = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const isInSettings = isAt('/settings') || SETTINGS_PAGES.some(({ href }) => isAt(href));

  return (
    <div className="pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:flex md:pb-0">
      {/* Phones: the name on top, the menu under the thumb */}
      <header className="border-border bg-surface border-b md:hidden">
        <div className="flex h-15 items-center justify-between gap-4 px-5">
          <Link href="/" className="shrink-0 rounded-md">
            <Logo className="text-lg" />
          </Link>
          <BusinessName />
        </div>
      </header>

      {/* Tablets: a rail of icons. Laptops and more: every page, one click away */}
      <div
        data-bottom-bar
        className="border-border bg-surface fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)] md:sticky md:inset-auto md:top-0 md:flex md:h-dvh md:w-23 md:shrink-0 md:flex-col md:overflow-y-auto md:border-e md:border-t-0 md:pb-0 lg:w-64"
      >
        <header className="hidden px-3 pt-5 pb-4 md:block lg:px-5">
          <Link href="/" className="mx-auto block w-fit rounded-md lg:mx-0">
            <Logo className="text-xl lg:text-[1.375rem]" />
          </Link>
          <div className="mt-5 hidden lg:block">
            <BusinessName />
          </div>
        </header>
        <nav aria-label={t('label')} className="md:flex-1 md:px-2.5 md:pb-4 lg:px-3">
          <ul className="mx-auto flex max-w-lg md:max-w-none md:flex-col md:gap-1">
            {main.map((item) => (
              <li key={item.key} className="min-w-0 flex-1 md:flex-none">
                <NavLink item={item} isHere={isAt(item.href)} />
              </li>
            ))}
            <li className="min-w-0 flex-1 md:flex-none lg:hidden">
              <NavLink item={SETTINGS} isHere={isInSettings} />
            </li>
          </ul>
          <div className="border-border-subtle mt-4 hidden border-t pt-4 lg:block">
            <Link
              href="/settings"
              aria-current={isAt('/settings') ? 'page' : undefined}
              className="text-muted hover:text-foreground flex min-h-9 items-center px-3 text-sm font-semibold"
            >
              {t('settings')}
            </Link>
            <ul className="mt-1 space-y-1">
              {SETTINGS_PAGES.filter(allowed).map((item) => (
                <li key={item.key}>
                  <NavLink item={item} isHere={isAt(item.href)} />
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      <main className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

function NavLink({ item, isHere }: { item: Item; isHere: boolean }) {
  const t = useTranslations('nav');
  const { href, key, icon: Icon } = item;
  return (
    <Link
      href={href}
      aria-current={isHere ? 'page' : undefined}
      className={cn(
        'group relative flex min-h-17 flex-col items-center justify-center gap-1 px-1 text-center text-xs leading-tight font-semibold transition-colors md:rounded-lg md:py-2 lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-start lg:text-base',
        isHere
          ? 'text-primary lg:bg-primary-soft'
          : 'text-secondary hover:text-foreground lg:hover:bg-background',
      )}
    >
      <span
        className={cn(
          'grid h-8 w-14 place-items-center rounded-lg transition-colors lg:h-auto lg:w-auto lg:bg-transparent',
          isHere ? 'bg-primary-soft' : 'group-hover:bg-sunken lg:group-hover:bg-transparent',
        )}
      >
        <Icon aria-hidden className="size-5.5 lg:size-5" />
      </span>
      <span className="max-w-full truncate">{t(key)}</span>
    </Link>
  );
}

/** A list when there is a choice. */
function BusinessName() {
  const t = useTranslations('nav');
  const { me, current, select } = useSession();
  if (me.memberships.length < 2) {
    return <p className="truncate font-semibold">{current?.business.name}</p>;
  }
  return (
    <select
      aria-label={t('switchBusiness')}
      value={current?.business.id}
      onChange={(event) => select(event.target.value)}
      className="control font-semibold max-lg:max-w-56"
    >
      {me.memberships.map(({ business }) => (
        <option key={business.id} value={business.id}>
          {business.name}
        </option>
      ))}
    </select>
  );
}
