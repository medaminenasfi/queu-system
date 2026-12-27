import { useLocale, useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';

/** A plain link: the API answers with Google's address. */
export function GoogleButton() {
  const t = useTranslations('auth');
  return (
    <a
      href={`/api/v1/auth/google?locale=${useLocale()}`}
      className={buttonVariants({ variant: 'outline', className: 'w-full' })}
    >
      {t('google')}
    </a>
  );
}

export function Or() {
  const t = useTranslations('auth');
  return (
    <p className="text-muted before:bg-border after:bg-border my-6 flex items-center gap-4 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
      {t('or')}
    </p>
  );
}
