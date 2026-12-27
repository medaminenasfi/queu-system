import { pageTitle, prepareLocale } from '@/lib/page';
import { siteConfig } from '@/lib/site-config';
import { Profile } from './profile';

export const generateMetadata = pageTitle('profile');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  const { sms } = await siteConfig();
  return <Profile canAddPhone={sms} />;
}
