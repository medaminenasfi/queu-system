import { CircleAlert, CircleCheck, Info, type LucideIcon, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const TONES = {
  error: { icon: CircleAlert, className: 'bg-danger-soft text-danger' },
  success: { icon: CircleCheck, className: 'bg-success-soft text-success-foreground' },
  warning: { icon: TriangleAlert, className: 'bg-warning-soft text-warning-foreground' },
  info: { icon: Info, className: 'bg-primary-soft text-foreground' },
} as const;

/** Something to know, on the page from the start. */
export function Notice({
  tone,
  className,
  children,
  ...props
}: {
  tone: keyof typeof TONES;
  className?: string;
  role?: 'alert' | 'status';
  children: ReactNode;
}) {
  const { icon: Icon, className: colours } = TONES[tone];
  return (
    <div className={cn('flex gap-3 rounded-lg px-4 py-3', colours, className)} {...props}>
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** The answer to an action. Read out by screen readers as soon as it appears. */
export function Alert({ kind, children }: { kind: 'error' | 'success'; children: ReactNode }) {
  return (
    <Notice tone={kind} role={kind === 'error' ? 'alert' : 'status'} className="animate-rise">
      {children}
    </Notice>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  /** What to do about it. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-4 px-4 py-8 text-center">
      <span className="bg-sunken text-muted grid size-12 place-items-center rounded-lg">
        <Icon aria-hidden className="size-6" />
      </span>
      <p className="text-secondary max-w-sm">{title}</p>
      {children}
    </div>
  );
}

const Bone = ({ className }: { className: string }) => (
  <div className={cn('bg-sunken animate-pulse rounded-lg', className)} />
);

/** The shape of what is coming, so that nothing jumps when it arrives. */
export function Loading({ shape = 'page' }: { shape?: 'page' | 'panel' | 'rows' }) {
  const t = useTranslations('common');
  return (
    <div role="status">
      <span className="sr-only">{t('loading')}</span>
      {shape === 'rows' ? (
        <div aria-hidden className="space-y-3">
          <Bone className="h-12" />
          <Bone className="h-12" />
          <Bone className="h-12" />
        </div>
      ) : (
        <div aria-hidden className="space-y-6">
          {shape === 'page' && <Bone className="h-10 w-56 max-w-full" />}
          <Bone className="h-44 rounded-xl" />
          <Bone className="h-64 rounded-xl" />
        </div>
      )}
    </div>
  );
}
