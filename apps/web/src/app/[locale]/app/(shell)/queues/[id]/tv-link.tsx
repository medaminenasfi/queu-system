'use client';

import type { BusinessDetails, QueueSettings } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CopyButton } from '@/components/copy-button';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';

export function TvLink({
  business,
  queue,
  onChange,
}: {
  business: BusinessDetails;
  queue: QueueSettings;
  onChange: () => void;
}) {
  const t = useTranslations('tv');
  const errorText = useErrorText();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const path = `/queues/${queue.id}/display-key`;

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    try {
      setUrl(await action());
      onChange();
    } catch (problem) {
      setError(problem);
    }
    setBusy(false);
  };
  const create = () => run(async () => (await api<{ url: string }>(path, { method: 'POST' })).url);
  const remove = () =>
    run(async () => {
      await api(path, { method: 'DELETE' });
      return null;
    });

  return (
    <Section title={t('title')}>
      <div className="max-w-prose space-y-4">
        <p>{t('text')}</p>
        {business.plan === 'FREE' && <UpgradeNote>{t('upgrade')}</UpgradeNote>}
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
        {url && (
          <div className="border-primary/30 bg-primary/5 space-y-3 rounded-lg border p-4">
            <p>{t('open')}</p>
            <p dir="ltr" className="text-sm break-all">
              {url}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <CopyButton text={url} />
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: 'outline' })}
              >
                {t('here')}
              </a>
            </div>
          </div>
        )}
        {queue.hasDisplay && !url && (
          <p>
            <span className="font-medium">{t('connected')}</span>{' '}
            <span className="text-muted">{t('replaceHint')}</span>
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          {business.plan === 'PRO' && !url && (
            <Button
              variant={queue.hasDisplay ? 'outline' : 'primary'}
              disabled={busy}
              onClick={create}
            >
              {t(queue.hasDisplay ? 'replace' : 'create')}
            </Button>
          )}
          {queue.hasDisplay && (
            <Button variant="danger" disabled={busy} onClick={remove}>
              {t('remove')}
            </Button>
          )}
        </div>
      </div>
    </Section>
  );
}
