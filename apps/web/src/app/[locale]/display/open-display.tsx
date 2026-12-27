'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useErrorText } from '@/components/ui/form';
import { useRouter } from '@/i18n/navigation';
import { api, ApiError } from '@/lib/api';
import { DisplayMessage } from './display-message';

/** Turns the secret link into a cookie, then leaves it out of the address bar. */
export function OpenDisplay() {
  const t = useTranslations('display');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const router = useRouter();
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const key = window.location.hash.slice(1);
    api<{ queueId: string }>('/display/session', { method: 'POST', body: { key } }).then(
      ({ queueId }) => router.replace(`/display/${queueId}`),
      setError,
    );
  }, [router]);

  if (error === null) return <DisplayMessage>{common('loading')}</DisplayMessage>;
  const isBadKey = error instanceof ApiError && [400, 401].includes(error.status);
  return <DisplayMessage>{isBadKey ? t('openAgain') : errorText(error)}</DisplayMessage>;
}
