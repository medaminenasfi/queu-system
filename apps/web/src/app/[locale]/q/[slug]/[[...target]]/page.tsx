import type { Locale, PublicBusiness } from '@dowr/shared';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { serverApi } from '@/lib/server-api';

type Props = PageProps<'/[locale]/q/[slug]/[[...target]]'>;

const getBusiness = cache(async (slug: string) =>
  serverApi<PublicBusiness>(`/public/businesses/${encodeURIComponent(slug)}`, await headers()),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await getBusiness((await params).slug))?.name };
}

/** Shown after a scan. The queue module (01-queue) replaces the message with the join form. */
export default async function BusinessPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);
  const business = await getBusiness(slug);
  if (!business) notFound();
  const t = await getTranslations('publicBusiness');

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <div className="self-end">
        <LocaleSwitcher />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-4 pb-20">
        {/* Resized by the API already */}
        {business.logoUrl && (
          <img src={business.logoUrl} alt="" className="max-h-24 max-w-48 self-start rounded-lg" />
        )}
        <h1 className="text-3xl font-semibold">{business.name}</h1>
        <p className="text-lg">{t('soonTitle')}</p>
        <p className="text-muted">{t('soonText')}</p>
      </div>
    </main>
  );
}
