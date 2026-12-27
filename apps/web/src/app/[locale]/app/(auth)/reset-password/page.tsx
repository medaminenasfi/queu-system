import { pageTitle, prepareLocale } from '@/lib/page';
import { ResetForm } from './reset-form';

export const generateMetadata = pageTitle('reset');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <ResetForm />;
}
