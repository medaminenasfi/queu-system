'use client';

import { useTranslations } from 'next-intl';
import { isAllowed, SETTINGS_PAGES } from '@/components/app-shell';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { useSession } from '@/components/session-provider';
import { LinkRow, Rows } from '@/components/ui/rows';
import { PageHeader, Panel } from '@/components/ui/section';

export function SettingsMenu() {
  const t = useTranslations('settings');
  const nav = useTranslations('nav');
  const { current } = useSession();
  return (
    <>
      <PageHeader title={nav('settings')} actions={<LocaleSwitcher />} />
      <Panel className="max-w-3xl overflow-hidden p-0 sm:p-0">
        <Rows>
          {SETTINGS_PAGES.filter((item) => isAllowed(item, current?.role)).map(
            ({ href, key, icon }) => (
              <LinkRow key={key} href={href} icon={icon} title={nav(key)} text={t(key)} />
            ),
          )}
        </Rows>
      </Panel>
    </>
  );
}
