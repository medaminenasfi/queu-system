'use client';

import { Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from './ui/button';

export function CopyButton({ text }: { text: string }) {
  const t = useTranslations('entryPoints');
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}
    >
      <Copy aria-hidden className="size-5" />
      {t(copied ? 'copied' : 'copy')}
    </Button>
  );
}
