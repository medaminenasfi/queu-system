import { pageTitle, prepareLocale } from '@/lib/page';
import { siteConfig } from '@/lib/site-config';
import { Subscription } from './subscription';

export const generateMetadata = pageTitle('subscription');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Subscription config={await siteConfig()} />;
}
