import { SessionProvider } from '@/components/session-provider';
import { pageTitle, prepareLocale } from '@/lib/page';
import { AdminBusinesses } from './admin-businesses';

export const generateMetadata = pageTitle('admin');

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  await prepareLocale(props);
  return (
    <SessionProvider>
      <AdminBusinesses />
    </SessionProvider>
  );
}
