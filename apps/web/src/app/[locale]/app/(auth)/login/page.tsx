import { pageTitle, prepareLocale } from '@/lib/page';
import { LoginForm } from '@/components/login-form';

export const generateMetadata = pageTitle('login');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return <LoginForm />;
}
