import type { Locale } from '@dowr/shared';
import type messages from '../../messages/fr.json';

// Unknown translation keys become type errors
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
