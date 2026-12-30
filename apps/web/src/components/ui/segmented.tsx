import { cn } from '@/lib/cn';

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** Colours when chosen. White by default. */
  className?: string;
}

/** A few choices, one of them chosen. */
export function Segmented<T extends string>({
  label,
  value,
  segments,
  disabled = false,
  onChange,
  className,
}: {
  label: string;
  value: T;
  segments: Segment<T>[];
  disabled?: boolean;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('bg-sunken grid auto-cols-fr grid-flow-col gap-1 rounded-lg p-1', className)}
    >
      {segments.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={value === item.value}
          disabled={disabled}
          onClick={() => value !== item.value && onChange(item.value)}
          className={cn(
            'min-h-11 rounded-md px-2 text-sm leading-tight font-semibold transition-colors duration-150 sm:text-base',
            value === item.value
              ? (item.className ?? 'bg-surface text-foreground ring-border ring-1')
              : 'text-secondary hover:text-foreground hover:bg-surface/60',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
