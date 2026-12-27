import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 px-5">
      <h1 className="text-3xl font-semibold">{t('title')}</h1>
      <p className="text-muted">{t('text')}</p>
      <Link href="/" className={buttonVariants()}>
        {t('action')}
      </Link>
    </main>
  );
}
