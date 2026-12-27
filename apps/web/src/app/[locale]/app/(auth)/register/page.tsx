import { pageTitle, prepareLocale } from '@/lib/page';
import { RegisterForm } from './register-form';

export const generateMetadata = pageTitle('register');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <RegisterForm />;
}
