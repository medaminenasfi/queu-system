import { useTranslations } from 'next-intl';
import { SiteHeader } from '@/components/site-header';
import { buttonVariants } from '@/components/ui/button';
import { Plate } from '@/components/ui/plate';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader links={false} />
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-4 px-5 py-16 text-center">
        <Plate aria-hidden tone="quiet" className="mb-4 text-8xl">
          404
        </Plate>
        <h1 className="text-title">{t('title')}</h1>
        <p className="text-secondary">{t('text')}</p>
        <Link href="/" className={buttonVariants({ className: 'mt-3' })}>
          {t('action')}
        </Link>
      </main>
    </div>
  );
}
