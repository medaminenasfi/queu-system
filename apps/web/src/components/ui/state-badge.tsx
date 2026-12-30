import type { QueueSettings } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

export type QueueState = QueueSettings['state'];

const COLOURS: Record<QueueState, string> = {
  OPEN: 'bg-success-soft text-success-foreground',
  PAUSED: 'bg-warning-soft text-warning-foreground',
  CLOSED: 'bg-sunken text-secondary',
};
const DOTS: Record<QueueState, string> = {
  OPEN: 'bg-success',
  PAUSED: 'bg-accent',
  CLOSED: 'bg-border-strong',
};

export function StateBadge({ state }: { state: QueueState }) {
  const t = useTranslations('console');
  return (
    <span
      className={cn(
        'text-caption inline-flex items-center gap-2 rounded-md px-2.5 py-1 font-semibold whitespace-nowrap',
        COLOURS[state],
      )}
    >
      <span aria-hidden className={cn('size-2 rounded-full', DOTS[state])} />
      {t(state)}
    </span>
  );
}
