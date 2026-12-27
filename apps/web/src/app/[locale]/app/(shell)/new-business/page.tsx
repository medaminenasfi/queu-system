import { pageTitle, prepareLocale } from '@/lib/page';
import { NewBusiness } from './new-business';

export const generateMetadata = pageTitle('newBusiness');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <NewBusiness />;
}
