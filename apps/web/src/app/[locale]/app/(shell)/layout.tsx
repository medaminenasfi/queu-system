import { AppShell } from '@/components/app-shell';
import { SessionProvider } from '@/components/session-provider';

export default function ShellLayout({ children }: LayoutProps<'/[locale]/app'>) {
  return (
    <SessionProvider>
      <AppShell>{children}</AppShell>
    </SessionProvider>
  );
}
