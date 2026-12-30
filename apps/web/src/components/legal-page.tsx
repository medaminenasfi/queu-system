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
  const parts = content[locale].map((part, index) => ({ ...part, id: `part-${index + 1}` }));
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-20 sm:px-8 lg:pt-20 lg:pb-28">
        <h1 className="text-display">{t(title)}</h1>
        <p className="text-muted mt-4">
          <bdi>{operator}</bdi> · <bdi>{date}</bdi>
          {email && (
            <>
              {' · '}
              <a href={`mailto:${email}`} dir="ltr" className="link">
                {email}
              </a>
            </>
          )}
        </p>
        <div className="mt-10 grid gap-x-16 gap-y-8 lg:mt-14 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <nav
            aria-label={t(title)}
            className="border-border hidden border-s-2 lg:sticky lg:top-10 lg:block lg:max-h-[calc(100dvh-5rem)] lg:self-start lg:overflow-y-auto"
          >
            <ul className="space-y-1">
              {parts.map(({ id, heading }) => (
                <li key={id}>
                  <a
                    href={`#${id}`}
                    className="text-secondary hover:text-primary block py-1.5 ps-5 leading-snug"
                  >
                    {heading}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="max-w-[42rem] space-y-10 leading-relaxed">
            {parts.map(({ id, heading, text, list }) => (
              <section key={id} id={id}>
                <h2 className="text-heading">{heading}</h2>
                {text?.map((paragraph) => (
                  <p key={paragraph} className="mt-3">
                    {paragraph}
                  </p>
                ))}
                {list && (
                  <ul className="marker:text-primary mt-3 list-disc space-y-1.5 ps-6">
                    {list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
