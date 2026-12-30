import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { siteConfig } from '@/lib/site-config';
import { Logo } from './ui/plate';

const LINKS = ['pricing', 'privacy', 'terms'] as const;
const LINK = 'hover:text-foreground flex min-h-11 items-center underline-offset-4 hover:underline';

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const { email } = await siteConfig();
  return (
    <footer className="border-border bg-surface border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-x-10 gap-y-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <Logo />
        <nav aria-label={t('label')} className="text-secondary flex flex-wrap gap-x-7">
          {LINKS.map((key) => (
            <Link key={key} href={`/${key}`} className={LINK}>
              {t(key)}
            </Link>
          ))}
          {email && (
            <a href={`mailto:${email}`} className={LINK}>
              {t('contact')}
            </a>
          )}
        </nav>
      </div>
    </footer>
  );
}
