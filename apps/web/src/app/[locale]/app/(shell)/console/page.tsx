import { pageTitle, prepareLocale } from '@/lib/page';
import { Console } from './console';

export const generateMetadata = pageTitle('console');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Console />;
}
