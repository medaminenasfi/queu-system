'use client';

import { type BusinessDetails, MAX_SLIDES, type Slide } from '@dowr/shared';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { Alert } from '@/components/ui/feedback';
import { useErrorText } from '@/components/ui/form';
import { Section } from '@/components/ui/section';
import { UpgradeNote } from '@/components/upgrade-note';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

/** Pictures for the TV screens. */
export function SlidesForm({ business }: { business: BusinessDetails }) {
  const t = useTranslations('tv');
  const errorText = useErrorText();
  const path = `/businesses/${business.id}/slides`;
  const { data: slides = [], error: loadError, reload } = useApi<Slide[]>(path);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const problem = error ?? loadError ?? null;

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    await action().catch(setError);
    reload();
    setBusy(false);
  }
  const upload = (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return api<Slide>(path, { method: 'POST', body });
  };

  return (
    <Section title={t('slides')} description={t('slidesText')} split>
      <div className="space-y-4">
        {slides.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {slides.map(({ id, url }, index) => (
              <li
                key={id}
                className="border-border bg-board relative overflow-hidden rounded-lg border"
              >
                <img
                  src={url}
                  alt={t('slide', { number: index + 1 })}
                  className="aspect-video w-full object-contain"
                />
                <Button
                  variant="outline"
                  aria-label={t('removeSlide', { number: index + 1 })}
                  disabled={busy}
                  size="icon"
                  className="absolute end-1 top-1"
                  onClick={() => run(() => api(`/slides/${id}`, { method: 'DELETE' }))}
                >
                  <X aria-hidden className="size-5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {problem !== null && <Alert kind="error">{errorText(problem)}</Alert>}
        {business.plan === 'FREE' ? (
          <UpgradeNote>{t('upgrade')}</UpgradeNote>
        ) : (
          slides.length < MAX_SLIDES && (
            <FileButton busy={busy} onFile={(file) => void run(() => upload(file))}>
              {t('addSlide')}
            </FileButton>
          )
        )}
      </div>
    </Section>
  );
}
