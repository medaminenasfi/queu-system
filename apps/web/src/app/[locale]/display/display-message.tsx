import type { ReactNode } from 'react';

export function DisplayMessage({ children }: { children: ReactNode }) {
  return (
    <main className="bg-foreground flex min-h-dvh items-center justify-center p-8 text-center text-3xl text-white">
      <p>{children}</p>
    </main>
  );
}
