'use client';

import { BellRing } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';

type State = 'none' | 'ask' | 'on' | 'blocked' | 'failed' | 'iphone';

const isIPhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // iPads pretend to be Macs
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
const isSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

/** Alerts for a closed page, and an honest text about what this phone can and cannot do. */
export function PushButton({ token, pushKey }: { token: string; pushKey: string | null }) {
  const t = useTranslations('push');
  const [state, setState] = useState<State>('none');
  const [busy, setBusy] = useState(false);

  const subscribe = useCallback(async () => {
    setBusy(true);
    try {
      await navigator.serviceWorker.register('/sw.js');
      const { pushManager } = await navigator.serviceWorker.ready;
      const subscription = await pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: pushKey!,
      });
      const { endpoint, keys } = subscription.toJSON();
      await api(`/public/ticket/${token}/push-subscribe`, {
        method: 'POST',
        body: { endpoint, keys },
      });
      setState('on');
    } catch {
      setState(Notification.permission === 'denied' ? 'blocked' : 'failed');
    }
    setBusy(false);
  }, [token, pushKey]);

  useEffect(() => {
    if (!pushKey) return;
    if (!isSupported()) return setState(isIPhone() ? 'iphone' : 'none');
    if (Notification.permission === 'denied') setState('blocked');
    // Allowed on an earlier visit: no need to ask again
    else if (Notification.permission === 'granted') void subscribe();
    else setState('ask');
  }, [pushKey, subscribe]);

  if (state === 'on') {
    return (
      <p role="status" className="text-primary flex items-center gap-2 font-medium">
        <BellRing aria-hidden className="size-5 shrink-0" />
        {t('on')}
      </p>
    );
  }
  return (
    <>
      <p>{t('keepOpen')}</p>
      {(state === 'ask' || state === 'failed') && (
        <Button
          disabled={busy}
          className="w-full"
          onClick={() =>
            void Notification.requestPermission().then((answer) =>
              answer === 'granted'
                ? subscribe()
                : setState(answer === 'denied' ? 'blocked' : 'ask'),
            )
          }
        >
          <BellRing aria-hidden className="size-5" />
          {t('ask')}
        </Button>
      )}
      {state === 'failed' && <p className="text-danger">{t('failed')}</p>}
      {state === 'blocked' && <p className="text-muted text-sm">{t('blocked')}</p>}
      {state === 'iphone' && (
        <details className="border-border bg-surface rounded-lg border px-4 py-3">
          <summary className="cursor-pointer font-medium">{t('iphoneTitle')}</summary>
          <ol className="mt-3 list-decimal space-y-1.5 ps-5">
            <li>{t('iphone1')}</li>
            <li>{t('iphone2')}</li>
            <li>{t('iphone3')}</li>
          </ol>
        </details>
      )}
    </>
  );
}
