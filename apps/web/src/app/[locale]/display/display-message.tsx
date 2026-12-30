import type { ReactNode } from 'react';
import { Logo } from '@/components/ui/plate';

export function DisplayMessage({ children }: { children: ReactNode }) {
  return (
    <main
      data-inverse
      className="bg-board flex min-h-dvh flex-col items-center justify-center gap-10 p-8 text-center text-white"
    >
      <Logo className="text-4xl" />
      <h1 className="max-w-3xl font-sans text-3xl leading-snug font-normal text-balance">
        {children}
      </h1>
    </main>
  );
}
