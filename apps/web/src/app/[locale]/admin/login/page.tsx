import { AuthFrame } from '@/components/auth-frame';
import { LoginForm } from '@/components/login-form';
import { pageTitle, prepareLocale } from '@/lib/page';

export const generateMetadata = pageTitle('admin');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return (
    <AuthFrame>
      <LoginForm staffOnly />
    </AuthFrame>
  );
}
