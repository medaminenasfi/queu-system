import { cn } from '@/lib/cn';
import { Plate } from './ui/plate';

const SHOWN = 7;

/** The line as it is: a blank plate for each person ahead, then yours. Written in words next to it. */
export function Line({
  ahead,
  code,
  className,
}: {
  ahead: number;
  code: string;
  className?: string;
}) {
  const shown = Math.min(ahead, SHOWN);
  return (
    <div aria-hidden className={cn('flex items-center gap-1.5', className)}>
      {ahead > shown && <span className="me-0.5 text-sm font-semibold">+{ahead - shown}</span>}
      {Array.from({ length: shown }, (_, index) => (
        <span
          key={index}
          className="h-6 w-5 rounded-sm border border-current bg-current/15 opacity-80"
        />
      ))}
      <Plate tone="called" className="ms-1 text-lg">
        <bdi>{code}</bdi>
      </Plate>
    </div>
  );
}
