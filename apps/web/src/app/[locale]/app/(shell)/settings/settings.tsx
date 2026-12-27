'use client';

import type { Role } from '@dowr/shared';
import {
  ChevronRight,
  CreditCard,
  MapPin,
  MessageSquare,
  Store,
  UserRound,
  Users,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { PageTitle } from '@/components/ui/section';
import { Link } from '@/i18n/navigation';

const ITEMS = [
  { href: '/business', key: 'business', icon: Store, roles: ['OWNER'] },
  { href: '/branches', key: 'branches', icon: MapPin, roles: ['OWNER'] },
  { href: '/subscription', key: 'subscription', icon: CreditCard, roles: ['OWNER'] },
  { href: '/feedback', key: 'feedback', icon: MessageSquare, roles: ['OWNER', 'MANAGER'] },
  { href: '/team', key: 'team', icon: Users, roles: ['OWNER'] },
  { href: '/profile', key: 'profile', icon: UserRound, roles: null },
] as const satisfies { href: string; key: string; icon: unknown; roles: readonly Role[] | null }[];

export function SettingsMenu() {
  const t = useTranslations('settings');
  const nav = useTranslations('nav');
  const { current } = useSession();
  const items = ITEMS.filter(
    ({ roles }) => !roles || (current && (roles as readonly Role[]).includes(current.role)),
  );
  return (
    <>
      <PageTitle>{nav('settings')}</PageTitle>
      <ul className="border-border bg-surface divide-border divide-y rounded-xl border">
        {items.map(({ href, key, icon: Icon }) => (
          <li key={key}>
            <Link href={href} className="flex min-h-16 items-center gap-4 px-5 py-3">
              <Icon aria-hidden className="text-primary size-6 shrink-0" />
              <span className="flex-1">
                <span className="block font-medium">{nav(key)}</span>
                <span className="text-muted text-sm">{t(key)}</span>
              </span>
              <ChevronRight aria-hidden className="text-muted size-5 rtl:rotate-180" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6">
        <LocaleSwitcher />
      </div>
    </>
  );
}
