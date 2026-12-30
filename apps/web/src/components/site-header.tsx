import { Menu } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { LocaleSwitcher } from './locale-switcher';
import { buttonVariants } from './ui/button';
import { Logo } from './ui/plate';

const MENU = 'site-menu';

/**
 * `enamel`: part of the blue first screen of the home page.
 * `links={false}`: login pages, which have their own.
 */
export function SiteHeader({
  enamel = false,
  links = true,
}: {
  enamel?: boolean;
  links?: boolean;
}) {
  const t = useTranslations('home');
  const footer = useTranslations('footer');
  const common = useTranslations('common');
  const ghost = enamel
    ? 'text-white hover:bg-white/10'
    : 'text-secondary hover:bg-sunken hover:text-foreground';

  return (
    <header
      data-inverse={enamel || undefined}
      className={enamel ? 'bg-primary' : 'border-border bg-surface border-b'}
    >
      <div className="mx-auto flex h-18 max-w-6xl items-center gap-2 px-5 sm:gap-3 sm:px-8">
        <Link href="/" className="me-auto rounded-md">
          <Logo tone={enamel ? 'inverse' : 'brand'} />
        </Link>
        {links && (
          <nav aria-label={common('menu')} className="hidden items-center gap-1 md:flex">
            <Link
              href="/pricing"
              className={cn(buttonVariants({ variant: 'ghost' }), 'px-3.5', ghost)}
            >
              {footer('pricing')}
            </Link>
            <Link
              href="/login"
              prefetch={false}
              className={cn(buttonVariants({ variant: 'ghost' }), 'px-3.5', ghost)}
            >
              {t('login')}
            </Link>
            <Link
              href="/register"
              prefetch={false}
              className={cn(
                buttonVariants({ variant: enamel ? 'inverseOutline' : 'primary' }),
                'ms-1 me-2',
              )}
            >
              {t('register')}
            </Link>
          </nav>
        )}
        <LocaleSwitcher inverse={enamel} />
        {links && (
          <>
            {/* The browser opens, closes and focuses it: works before any JavaScript */}
            <button
              type="button"
              popoverTarget={MENU}
              aria-label={common('menu')}
              className={cn(
                'grid size-11 place-items-center rounded-lg transition-colors md:hidden',
                ghost,
              )}
            >
              <Menu aria-hidden className="size-6" />
            </button>
            <nav
              id={MENU}
              popover="auto"
              aria-label={common('menu')}
              className="bg-surface text-foreground shadow-float open:animate-rise border-border inset-x-3 top-[4.75rem] bottom-auto m-0 w-auto rounded-xl border p-3 md:hidden"
            >
              <ul>
                <li>
                  <Link href="/pricing" className={MENU_LINK}>
                    {footer('pricing')}
                  </Link>
                </li>
                <li>
                  <Link href="/login" prefetch={false} className={MENU_LINK}>
                    {t('login')}
                  </Link>
                </li>
                <li className="pt-2">
                  <Link
                    href="/register"
                    prefetch={false}
                    className={buttonVariants({ className: 'w-full' })}
                  >
                    {t('register')}
                  </Link>
                </li>
              </ul>
            </nav>
          </>
        )}
      </div>
    </header>
  );
}

const MENU_LINK =
  'hover:bg-sunken flex min-h-12 items-center rounded-lg px-3 text-lg font-semibold transition-colors';
