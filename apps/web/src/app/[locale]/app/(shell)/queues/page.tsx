import { pageTitle, prepareLocale } from '@/lib/page';
import { Queues } from './queues';

export const generateMetadata = pageTitle('queues');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Queues />;
}
