import { Mail, MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import type { SiteConfig } from '@/lib/site-config';

/** Opens a message that is already written. */
export function ContactButtons({
  config,
  text,
  quiet = false,
}: {
  config: SiteConfig;
  text: string;
  /** There is already a more important button next to these. */
  quiet?: boolean;
}) {
  const t = useTranslations('subscription');
  const body = encodeURIComponent(text);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      {config.whatsapp && (
        <a
          href={`https://wa.me/${config.whatsapp}?text=${body}`}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: quiet ? 'outline' : 'primary' })}
        >
          <MessageCircle aria-hidden className="size-5" />
          {t('whatsapp')}
        </a>
      )}
      {config.email && (
        <a
          href={`mailto:${config.email}?subject=Dowr&body=${body}`}
          className={buttonVariants({ variant: quiet || config.whatsapp ? 'outline' : 'primary' })}
        >
          <Mail aria-hidden className="size-5" />
          {t('email')}
        </a>
      )}
    </div>
  );
}
