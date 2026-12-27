import { pageTitle, prepareLocale } from '@/lib/page';
import { Home } from './home';

export const generateMetadata = pageTitle('home');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Home />;
}
