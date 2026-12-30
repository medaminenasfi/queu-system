import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Decoration only: write the number next to it for screen readers. */
export function Stars({ rating }: { rating: number }) {
  return (
    <span aria-hidden className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          className={cn(
            'size-5',
            value <= rating ? 'fill-accent text-accent' : 'text-border-strong',
          )}
        />
      ))}
    </span>
  );
}
