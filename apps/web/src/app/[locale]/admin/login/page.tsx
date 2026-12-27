import { SiteHeader } from '@/components/site-header';
import { pageTitle, prepareLocale } from '@/lib/page';
import { LoginForm } from '@/components/login-form';

export const generateMetadata = pageTitle('admin');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-5 py-10">
        <LoginForm staffOnly />
      </main>
    </>
  );
}
