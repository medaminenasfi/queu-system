import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-center leading-tight font-semibold transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&>svg]:shrink-0',
  {
    variants: {
      variant: {
        /** One per screen, if possible: what most people came to do. */
        primary:
          'bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active',
        secondary: 'bg-primary-soft text-primary hover:bg-primary/15',
        outline: 'border-border bg-surface hover:border-border-strong hover:bg-background border',
        ghost: 'text-secondary hover:bg-sunken hover:text-foreground',
        /** Asks first, or can be undone. */
        danger:
          'border-border bg-surface text-danger hover:border-danger/50 hover:bg-danger-soft border',
        /** The last step of something that can't be undone. */
        destructive: 'bg-danger hover:bg-danger-hover text-white',
        /** On enamel. */
        inverse: 'text-primary bg-white hover:bg-white/90',
        inverseOutline: 'border border-white/55 text-white hover:border-white hover:bg-white/10',
      },
      size: {
        md: 'min-h-11 px-4.5 py-2',
        /** Dense lists: smaller with a mouse, still 44px for a finger. */
        sm: 'min-h-11 px-3.5 py-1.5 text-sm md:min-h-9',
        lg: 'min-h-13 px-6 py-2.5 text-lg',
        /** The console: pressed all day, often without looking. */
        xl: 'min-h-16 w-full px-6 py-3 text-xl',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    /** Something is on its way: shows it, and refuses a second press. */
    loading?: boolean;
  };

export function Button({
  variant,
  size,
  className,
  type = 'button',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="size-5 animate-spin" />}
      {children}
    </button>
  );
}
