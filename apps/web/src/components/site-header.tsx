import { LocaleSwitcher } from './locale-switcher';
import { Link } from '@/i18n/navigation';

export function SiteHeader() {
  return (
    <header className="border-border bg-surface border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/" className="text-primary text-2xl font-bold">
          Dowr
        </Link>
        <LocaleSwitcher />
      </div>
    </header>
  );
}
