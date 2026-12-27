import { pageTitle, prepareLocale } from '@/lib/page';
import { BusinessSettings } from './business-settings';

export const generateMetadata = pageTitle('business');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <BusinessSettings />;
}
