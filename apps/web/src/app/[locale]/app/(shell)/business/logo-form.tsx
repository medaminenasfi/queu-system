'use client';

import type { BusinessDetails } from '@dowr/shared';
import { ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { api } from '@/lib/api';

export function LogoForm({ business }: { business: BusinessDetails }) {
  const t = useTranslations('logo');
  const errorText = useErrorText();
  const { reload } = useSession();
  const [logoUrl, setLogoUrl] = useState(business.logoUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const path = `/businesses/${business.id}/logo`;

  async function run(action: () => Promise<string | null>) {
    setBusy(true);
    setError(null);
    try {
      setLogoUrl(await action());
      reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  function upload(file: File) {
    const body = new FormData();
    body.append('file', file);
    return api<{ logoUrl: string }>(path, { method: 'POST', body }).then((item) => item.logoUrl);
  }

  return (
    <Section title={t('title')} description={t('hint')} split>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        {logoUrl ? (
          // Already resized by the API; next/image would only add work
          <img
            src={logoUrl}
            alt={business.name}
            className="border-border h-24 w-fit max-w-48 rounded-lg border object-contain"
          />
        ) : (
          <span className="border-border-strong text-muted grid size-24 shrink-0 place-items-center rounded-lg border border-dashed">
            <ImageIcon aria-hidden className="size-7" />
          </span>
        )}
        <div className="flex flex-wrap gap-3">
          <FileButton busy={busy} onFile={(file) => void run(() => upload(file))}>
            {t(busy ? 'uploading' : 'choose')}
          </FileButton>
          {logoUrl && (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => run(() => api(path, { method: 'DELETE' }).then(() => null))}
            >
              {t('remove')}
            </Button>
          )}
        </div>
      </div>
      {error !== null && (
        <div className="mt-4">
          <Alert kind="error">{errorText(error)}</Alert>
        </div>
      )}
    </Section>
  );
}
