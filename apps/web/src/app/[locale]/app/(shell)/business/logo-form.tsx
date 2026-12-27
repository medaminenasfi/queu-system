'use client';

import type { BusinessDetails } from '@dowr/shared';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSession } from '@/components/session-provider';
import { Button, buttonVariants } from '@/components/ui/button';
import { Alert, useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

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
    <Section title={t('title')}>
      <div className="flex flex-col items-start gap-4">
        {logoUrl && (
          // Already resized by the API; next/image would only add work
          <img src={logoUrl} alt={business.name} className="max-h-24 max-w-48 rounded-lg" />
        )}
        <p className="text-muted">{t('hint')}</p>
        <div className="flex flex-wrap gap-3">
          <label
            className={cn(
              buttonVariants({ variant: 'outline' }),
              'focus-within:outline-accent cursor-pointer focus-within:outline-3',
              busy && 'pointer-events-none opacity-55',
            )}
          >
            {t(busy ? 'uploading' : 'choose')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void run(() => upload(file));
              }}
            />
          </label>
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
        {error !== null && <Alert kind="error">{errorText(error)}</Alert>}
      </div>
    </Section>
  );
}
