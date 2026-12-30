import { ImagePlus, LoaderCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { buttonVariants } from './button';

/** A picture from the device or its camera. */
export function FileButton({
  busy,
  onFile,
  children,
}: {
  busy: boolean;
  onFile: (file: File) => void;
  children: React.ReactNode;
}) {
  const Icon = busy ? LoaderCircle : ImagePlus;
  return (
    <label
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'has-focus-visible:outline-focus cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2',
        busy && 'pointer-events-none opacity-50',
      )}
    >
      <Icon aria-hidden className={cn('size-5', busy && 'animate-spin')} />
      {children}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
