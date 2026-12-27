import { LegalPage } from '@/components/legal-page';
import { privacy } from '@/content/privacy';
import { pageTitle, prepareLocale } from '@/lib/page';

export const generateMetadata = pageTitle('privacy');

export default async function Page(props: PageProps<'/[locale]/privacy'>) {
  await prepareLocale(props);
  return <LegalPage title="privacy" content={privacy} />;
}
