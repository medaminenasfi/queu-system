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
  return (
    <label
      className={cn(
        buttonVariants({ variant: 'outline' }),
        'focus-within:outline-accent cursor-pointer focus-within:outline-3',
        busy && 'pointer-events-none opacity-55',
      )}
    >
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
