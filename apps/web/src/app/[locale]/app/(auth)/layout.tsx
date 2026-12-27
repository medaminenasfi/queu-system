import { SiteHeader } from '@/components/site-header';

export default function AuthLayout({ children }: LayoutProps<'/[locale]/app'>) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-5 py-10 sm:py-16">{children}</main>
    </>
  );
}
