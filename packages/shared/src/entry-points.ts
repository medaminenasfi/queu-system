import { z } from 'zod';
import type { Locale } from './locales.js';

export const ENTRY_POINT_TYPES = ['QR', 'NFC'] as const;
export const TARGET_TYPES = ['QUEUE'] as const;
export type TargetType = (typeof TARGET_TYPES)[number];

const label = z.string().trim().min(1, 'required').max(60, 'tooLong');
const target = {
  targetType: z.enum(TARGET_TYPES),
  /** Empty: the business page, where the customer chooses a queue. */
  targetId: z.string().min(1).max(40).nullable(),
};

export const createEntryPointSchema = z.object({
  type: z.enum(ENTRY_POINT_TYPES),
  label,
  targetType: target.targetType.default('QUEUE'),
  targetId: target.targetId.default(null),
});
export const updateEntryPointSchema = z.object({ label, ...target }).partial();

export interface EntryPointSummary {
  id: string;
  type: (typeof ENTRY_POINT_TYPES)[number];
  label: string;
  url: string;
  targetType: TargetType;
  targetId: string | null;
  scans: number;
}
/** Where a scan leads. */
export interface ScanResult {
  slug: string;
  languages: Locale[];
  targetType: TargetType;
  targetId: string | null;
  /** Permission to join for JOIN_SECONDS: the join page alone can't be shared. */
  joinToken: string;
}
export interface PublicBusiness {
  name: string;
  slug: string;
  logoUrl: string | null;
  languages: Locale[];
  /** The business's own colour. Null: Dowr's colours. */
  color: string | null;
  /** Show "Powered by Dowr". */
  branding: boolean;
}
export const JOIN_SECONDS = 15 * 60;
export const JOIN_COOKIE = 'dowr_join';
