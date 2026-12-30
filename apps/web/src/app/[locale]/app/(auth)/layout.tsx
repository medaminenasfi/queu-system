import { AuthFrame } from '@/components/auth-frame';

export default function AuthLayout({ children }: LayoutProps<'/[locale]/app'>) {
  return <AuthFrame>{children}</AuthFrame>;
}
