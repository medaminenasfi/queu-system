import { cn } from '@/lib/cn';

/** A share of a whole. The number is always written next to it. */
export function Meter({ value, className = 'bg-primary' }: { value: number; className?: string }) {
  return (
    <div aria-hidden className="bg-sunken h-2 overflow-hidden rounded-full">
      <div
        className={cn('h-full rounded-full', className)}
        style={{ width: `${Math.min(100, Math.round(value * 100))}%` }}
      />
    </div>
  );
}
