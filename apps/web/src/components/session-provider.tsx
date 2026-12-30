'use client';

import type { Me } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, use, useEffect, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useApi } from '@/lib/use-api';
import { Button } from './ui/button';
import { Alert, Loading } from './ui/feedback';
import { useErrorText } from './ui/form';

export type Membership = Me['memberships'][number];
interface Session {
  me: Me;
  reload: () => void;
  /** The business being managed; null until the user has one. */
  current: Membership | null;
  select: (businessId: string) => void;
}
const SessionContext = createContext<Session | null>(null);
const STORAGE_KEY = 'dowr.business';

export function SessionProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('common');
  const router = useRouter();
  const errorText = useErrorText();
  const { data: me, error, reload } = useApi<Me>('/me');
  const [selected, setSelected] = useState<string | null>(null);
  const loggedOut = error?.status === 401;

  useEffect(() => {
    if (loggedOut) router.replace('/login');
  }, [loggedOut, router]);

  if (error && !loggedOut) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-5 py-16">
        <Alert kind="error">{errorText(error)}</Alert>
        <Button onClick={reload}>{t('retry')}</Button>
      </main>
    );
  }
  if (!me) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <Loading />
      </main>
    );
  }

  const wanted = selected ?? localStorage.getItem(STORAGE_KEY);
  const current = me.memberships.find((item) => item.business.id === wanted) ?? me.memberships[0];
  const select = (businessId: string) => {
    localStorage.setItem(STORAGE_KEY, businessId);
    setSelected(businessId);
  };
  return (
    <SessionContext value={{ me, reload, current: current ?? null, select }}>
      {children}
    </SessionContext>
  );
}

export function useSession() {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession() needs <SessionProvider>');
  return session;
}
