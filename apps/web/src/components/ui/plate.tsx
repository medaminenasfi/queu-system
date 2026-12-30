import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type PlateTone = 'brand' | 'called' | 'inverse' | 'quiet';

/** A number on an enamel plate. Set the size with a text class: the rest follows. */
export function Plate({
  tone = 'brand',
  className,
  children,
  ...props
}: ComponentProps<'span'> & { tone?: PlateTone }) {
  return (
    <span data-tone={tone} className={cn('plate', className)} {...props}>
      {children}
    </span>
  );
}

/** The name of the product, as a street sign. */
export function Logo({ tone, className }: { tone?: PlateTone; className?: string }) {
  return (
    <Plate
      tone={tone}
      className={cn('px-[0.5em] pt-[0.26em] pb-[0.3em] text-[1.375rem]', className)}
    >
      Dowr
    </Plate>
  );
}
