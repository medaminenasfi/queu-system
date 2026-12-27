import type { Locale } from '@dowr/shared';

/** Change this date whenever the privacy policy or the terms change. */
export const LEGAL_UPDATED = '2026-12-27';

export interface LegalSection {
  heading: string;
  text?: string[];
  list?: string[];
}
export type LegalContent = Record<Locale, LegalSection[]>;
