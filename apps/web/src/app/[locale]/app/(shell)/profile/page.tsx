import { pageTitle, prepareLocale } from '@/lib/page';
import { Profile } from './profile';

export const generateMetadata = pageTitle('profile');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Profile />;
}
