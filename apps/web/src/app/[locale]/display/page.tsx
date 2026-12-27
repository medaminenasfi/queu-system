import type { Metadata } from 'next';
import { pageTitle, prepareLocale } from '@/lib/page';
import { OpenDisplay } from './open-display';

type Props = PageProps<'/[locale]/display'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  return {
    ...(await pageTitle('display')(props)),
    robots: { index: false },
    referrer: 'no-referrer',
  };
}

export default async function Page(props: Props) {
  await prepareLocale(props);
  return <OpenDisplay />;
}
