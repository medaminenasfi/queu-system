import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { siteConfig } from '@/lib/site-config';

const LINKS = ['pricing', 'privacy', 'terms'] as const;

export async function SiteFooter() {
  const t = await getTranslations('footer');
  const { email } = await siteConfig();
  return (
    <footer className="border-border border-t">
      <nav
        aria-label={t('label')}
        className="text-muted mx-auto flex max-w-5xl flex-wrap gap-x-6 px-5 py-6"
      >
        {LINKS.map((key) => (
          <Link key={key} href={`/${key}`} className="py-2.5">
            {t(key)}
          </Link>
        ))}
        {email && (
          <a href={`mailto:${email}`} className="py-2.5">
            {t('contact')}
          </a>
        )}
      </nav>
    </footer>
  );
}
