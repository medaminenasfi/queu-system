import { pageTitle, prepareLocale } from '@/lib/page';
import { siteConfig } from '@/lib/site-config';
import { RegisterForm } from './register-form';

export const generateMetadata = pageTitle('register');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  const { google } = await siteConfig();
  return <RegisterForm google={google} />;
}
