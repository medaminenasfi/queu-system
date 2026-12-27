import { LoginForm } from '@/components/login-form';
import { pageTitle, prepareLocale } from '@/lib/page';
import { siteConfig } from '@/lib/site-config';

export const generateMetadata = pageTitle('login');

export default async function Page(props: PageProps<'/[locale]/app/login'>) {
  await prepareLocale(props);
  const { google, sms } = await siteConfig();
  const { error } = await props.searchParams;
  return <LoginForm google={google} phone={sms} googleFailed={error === 'google'} />;
}
