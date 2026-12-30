import { ChevronRight, type LucideIcon, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { Button } from './button';

const PADDING = 'px-5 py-3.5 sm:px-6';

/** A list that fills a `flush` section, edge to edge. */
export function Rows({ children }: { children: ReactNode }) {
  return <ul className="divide-border-subtle divide-y">{children}</ul>;
}

export function Row({ className, children }: { className?: string; children: ReactNode }) {
  return <li className={cn(PADDING, className)}>{children}</li>;
}

/** The whole line opens the page. */
export function LinkRow({
  href,
  onClick,
  icon: Icon,
  title,
  text,
  end,
}: {
  href: string;
  onClick?: () => void;
  icon?: LucideIcon;
  title: ReactNode;
  text?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        className={cn(
          'hover:bg-background flex min-h-16 items-center gap-4 transition-colors focus-visible:-outline-offset-3',
          PADDING,
        )}
      >
        {Icon && (
          <span className="bg-primary-soft text-primary grid size-10 shrink-0 place-items-center rounded-lg">
            <Icon aria-hidden className="size-5" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          {text && <span className="text-muted block text-sm">{text}</span>}
        </span>
        {end}
        <ChevronRight aria-hidden className="text-muted size-5 shrink-0 rtl:rotate-180" />
      </Link>
    </li>
  );
}

/** Under the list: the way to add one more, its form, or why there is no room. */
export function RowsFooter({ children }: { children: ReactNode }) {
  return <div className={cn('border-border-subtle border-t', PADDING)}>{children}</div>;
}

export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="secondary" className="w-full sm:w-auto" onClick={onClick}>
      <Plus aria-hidden className="size-5" />
      {children}
    </Button>
  );
}
