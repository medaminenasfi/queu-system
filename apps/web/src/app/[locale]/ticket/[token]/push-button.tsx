'use client';

import { BellRing, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/form';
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
      <p role="status" className="flex items-start gap-3 font-semibold">
        <BellRing aria-hidden className="text-success mt-0.5 size-5 shrink-0" />
        {t('on')}
      </p>
    );
  }
  return (
    <>
      <p className="flex items-start gap-3">
        <Smartphone aria-hidden className="text-muted mt-0.5 size-5 shrink-0" />
        {t('keepOpen')}
      </p>
      {(state === 'ask' || state === 'failed') && (
        <Button
          loading={busy}
          className="w-full"
          onClick={() =>
            void Notification.requestPermission().then((answer) =>
              answer === 'granted'
                ? subscribe()
                : setState(answer === 'denied' ? 'blocked' : 'ask'),
            )
          }
        >
          {!busy && <BellRing aria-hidden className="size-5" />}
          {t('ask')}
        </Button>
      )}
      {state === 'failed' && <FieldError>{t('failed')}</FieldError>}
      {state === 'blocked' && <p className="text-muted ps-8 text-sm">{t('blocked')}</p>}
      {state === 'iphone' && (
        <details className="disclosure bg-background rounded-lg px-4">
          <summary>{t('iphoneTitle')}</summary>
          <ol className="list-decimal space-y-1.5 ps-5 pb-4">
            <li>{t('iphone1')}</li>
            <li>{t('iphone2')}</li>
            <li>{t('iphone3')}</li>
          </ol>
        </details>
      )}
    </>
  );
}
