'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useSession } from './session-provider';

/** Says what the plan doesn't include. Only the owner can change the plan, so only they get the link. */
export function UpgradeNote({ children, className }: { children: ReactNode; className?: string }) {
  const t = useTranslations('subscription');
  const { current } = useSession();
  return (
    <p className={cn('text-muted max-w-prose', className)}>
      {children}{' '}
      {current?.role === 'OWNER' && (
        <Link href="/subscription" className="text-primary font-medium underline">
          {t('see')}
        </Link>
      )}
    </p>
  );
}
