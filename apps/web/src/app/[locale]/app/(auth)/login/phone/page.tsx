import { pageTitle, prepareLocale } from '@/lib/page';
import { PhoneLogin } from './phone-login';

export const generateMetadata = pageTitle('login');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <PhoneLogin />;
}
