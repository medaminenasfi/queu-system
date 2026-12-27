import { pageTitle, prepareLocale } from '@/lib/page';
import { ForgotForm } from './forgot-form';

export const generateMetadata = pageTitle('forgot');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <ForgotForm />;
}
