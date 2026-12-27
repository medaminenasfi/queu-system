import { pageTitle, prepareLocale } from '@/lib/page';
import { EntryPoints } from './entry-points';

export const generateMetadata = pageTitle('entryPoints');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <EntryPoints />;
}
