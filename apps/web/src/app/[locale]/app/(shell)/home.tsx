'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '@/components/session-provider';
import { buttonVariants } from '@/components/ui/button';
import { PageTitle, Section } from '@/components/ui/section';
import { Link } from '@/i18n/navigation';
import { NewBusiness } from './new-business/new-business';

export function Home() {
  const t = useTranslations('dashboard');
  const { me, current } = useSession();
  if (!current) return <NewBusiness />;

  return (
    <>
      <PageTitle>{t('hello', { name: me.name })}</PageTitle>
      <Section title={current.business.name}>
        <p className="text-muted mb-5 max-w-prose">{t('soon')}</p>
        {current.role === 'OWNER' && (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/business" className={buttonVariants()}>
              {t('setHours')}
            </Link>
            <Link href="/team" className={buttonVariants({ variant: 'outline' })}>
              {t('invite')}
            </Link>
          </div>
        )}
      </Section>
    </>
  );
}
