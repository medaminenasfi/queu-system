import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

/** Opens beside the form, so nothing typed is lost. */
export function LegalLink({
  href,
  children,
}: {
  href: '/terms' | '/privacy';
  children: ReactNode;
}) {
  return (
    <Link href={href} prefetch={false} target="_blank" className="link font-normal">
      {children}
    </Link>
  );
}
