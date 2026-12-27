import { LegalPage } from '@/components/legal-page';
import { terms } from '@/content/terms';
import { pageTitle, prepareLocale } from '@/lib/page';

export const generateMetadata = pageTitle('terms');

export default async function Page(props: PageProps<'/[locale]/terms'>) {
  await prepareLocale(props);
  return <LegalPage title="terms" content={terms} />;
}
