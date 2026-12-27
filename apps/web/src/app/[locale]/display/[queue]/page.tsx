import type { Metadata } from 'next';
import { pageTitle, prepareLocale } from '@/lib/page';
import { DisplayScreen } from './display-screen';

type Props = PageProps<'/[locale]/display/[queue]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  return {
    ...(await pageTitle('display')(props)),
    robots: { index: false },
    referrer: 'no-referrer',
  };
}

export default async function Page(props: Props) {
  await prepareLocale(props);
  return <DisplayScreen queueId={(await props.params).queue} />;
}
