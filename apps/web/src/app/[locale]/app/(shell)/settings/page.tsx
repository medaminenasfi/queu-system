import { pageTitle, prepareLocale } from '@/lib/page';
import { SettingsMenu } from './settings';

export const generateMetadata = pageTitle('settings');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <SettingsMenu />;
}
