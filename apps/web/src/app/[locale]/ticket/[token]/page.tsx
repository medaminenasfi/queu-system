import type { TicketDetails } from '@dowr/shared';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PublicShell } from '@/components/public-shell';
import { pageTitle, prepareLocale } from '@/lib/page';
import { serverApi } from '@/lib/server-api';
import { TicketScreen } from './ticket-screen';

type Props = PageProps<'/[locale]/ticket/[token]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, token } = await props.params;
  // The address is the only key to this ticket: keep it out of search engines and referrers
  return {
    ...(await pageTitle('ticket')(props)),
    robots: { index: false },
    referrer: 'no-referrer',
    manifest: `/${locale}/ticket/${encodeURIComponent(token)}/manifest.webmanifest`,
  };
}

export default async function TicketPage(props: Props) {
  await prepareLocale(props);
  const { token } = await props.params;
  const path = `/public/ticket/${encodeURIComponent(token)}`;
  const details = await serverApi<TicketDetails>(path, await headers());
  if (!details) notFound();
  return (
    <PublicShell business={details.business}>
      <TicketScreen token={token} initial={details} />
    </PublicShell>
  );
}
