import type { Locale } from '@dowr/shared';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { LEGAL_UPDATED, type LegalContent } from '@/content/legal';
import { siteConfig } from '@/lib/site-config';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

export async function LegalPage({
  title,
  content,
}: {
  title: 'privacy' | 'terms';
  content: LegalContent;
}) {
  const t = await getTranslations('titles');
  const format = await getFormatter();
  const locale = (await getLocale()) as Locale;
  const { operator, email } = await siteConfig();
  const date = format.dateTime(new Date(LEGAL_UPDATED), { dateStyle: 'long', timeZone: 'UTC' });
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 pt-12 pb-20 leading-relaxed">
        <h1 className="text-4xl font-semibold">{t(title)}</h1>
        <p className="text-muted mt-3">
          <bdi>{operator}</bdi> · <bdi>{date}</bdi>
          {email && (
            <>
              {' · '}
              <a href={`mailto:${email}`} dir="ltr" className="underline">
                {email}
              </a>
            </>
          )}
        </p>
        {content[locale].map(({ heading, text, list }) => (
          <section key={heading} className="mt-9">
            <h2 className="text-xl font-semibold">{heading}</h2>
            {text?.map((paragraph) => (
              <p key={paragraph} className="mt-3">
                {paragraph}
              </p>
            ))}
            {list && (
              <ul className="mt-3 list-disc space-y-1.5 ps-6">
                {list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
