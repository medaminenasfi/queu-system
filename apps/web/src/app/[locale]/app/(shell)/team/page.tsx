import { pageTitle, prepareLocale } from '@/lib/page';
import { Team } from './team';

export const generateMetadata = pageTitle('team');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <Team />;
}
