import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('border-border bg-surface rounded-xl border p-5 sm:p-6', className)}>
      {children}
    </div>
  );
}

/**
 * A titled block. `split` puts the title beside the panel on wide screens: for settings, where
 * people look for a name first and a form second.
 */
export function Section({
  title,
  description,
  actions,
  split = false,
  flush = false,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  split?: boolean;
  /** The content reaches the edges of the panel, as lists do. */
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        'grid min-w-0 gap-3',
        split && 'xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-x-10',
      )}
    >
      <div
        className={cn(
          'flex flex-wrap items-end justify-between gap-x-6 gap-y-3',
          split && 'xl:flex-col xl:items-start xl:justify-start xl:pt-5',
        )}
      >
        <div className="max-w-prose">
          <h2 className="text-heading">{title}</h2>
          {description && <p className="text-muted mt-1 text-sm">{description}</p>}
        </div>
        {actions}
      </div>
      <Panel className={flush ? 'overflow-hidden p-0 sm:p-0' : undefined}>{children}</Panel>
    </section>
  );
}

export function PageHeader({
  title,
  description,
  back,
  badge,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** The page above this one. */
  back?: { href: string; label: string };
  badge?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 lg:mb-9">
      {back && (
        <Link
          href={back.href}
          className="text-secondary hover:text-foreground -mt-2 mb-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-x-8 gap-y-5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="text-title">{title}</h1>
            {badge}
          </div>
          {description && <p className="text-muted mt-1.5 max-w-prose">{description}</p>}
        </div>
        {actions && <div className="flex flex-col gap-3 sm:flex-row">{actions}</div>}
      </div>
    </div>
  );
}
