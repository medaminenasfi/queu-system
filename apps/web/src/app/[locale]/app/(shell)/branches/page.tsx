import { pageTitle, prepareLocale } from '@/lib/page';
import { Branches } from './branches';

export const generateMetadata = pageTitle('branches');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Branches />;
}
