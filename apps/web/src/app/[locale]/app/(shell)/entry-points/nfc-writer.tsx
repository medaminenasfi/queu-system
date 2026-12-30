'use client';

import { Nfc } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';

/** Not in the TypeScript library yet: https://w3c.github.io/web-nfc */
interface TagWriter {
  write(
    message: { records: { recordType: 'url'; data: string }[] },
    options: { signal: AbortSignal },
  ): Promise<void>;
}
declare global {
  interface Window {
    NDEFReader?: new () => TagWriter;
  }
}

/** Only Chrome on Android can write tags from a web page. Everyone else gets instructions. */
export function NfcWriter({ url }: { url: string }) {
  const t = useTranslations('entryPoints');
  const [state, setState] = useState<'idle' | 'waiting' | 'done' | 'failed' | 'help'>('idle');
  const abort = useRef<AbortController>(null);

  const write = async () => {
    if (!window.NDEFReader) return setState('help');
    abort.current = new AbortController();
    setState('waiting');
    try {
      const records = [{ recordType: 'url' as const, data: url }];
      await new window.NDEFReader().write({ records }, { signal: abort.current.signal });
      setState('done');
    } catch {
      setState(abort.current.signal.aborted ? 'idle' : 'failed');
    }
  };

  if (state === 'waiting') {
    return (
      <div className="space-y-2">
        <p role="status" className="font-semibold">
          {t('nfcHold')}
        </p>
        <Button variant="outline" onClick={() => abort.current?.abort()}>
          {t('nfcStop')}
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {state === 'done' && <Alert kind="success">{t('nfcDone')}</Alert>}
      {state === 'failed' && <Alert kind="error">{t('nfcFailed')}</Alert>}
      {state === 'help' && <p className="max-w-prose">{t('nfcHelp')}</p>}
      <Button variant="outline" onClick={write}>
        <Nfc aria-hidden className="size-5" />
        {t('nfcWrite')}
      </Button>
    </div>
  );
}
