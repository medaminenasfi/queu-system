import { z } from 'zod';
import { LOCALES, type Locale } from './locales.js';
import type { Plan } from './plans.js';

// Messages are translation keys (`validation.<key>`), never text.

export const ROLES = ['OWNER', 'MANAGER', 'STAFF'] as const;
export type Role = (typeof ROLES)[number];

const email = z.string().trim().toLowerCase().max(254, 'email').pipe(z.email('email'));
const password = z.string().min(8, 'passwordShort').max(128, 'tooLong');
const personName = z.string().trim().min(1, 'required').max(80, 'tooLong');
const token = z.string().min(20, 'required').max(200, 'tooLong');
export const localeSchema = z.enum(LOCALES);

export const registerSchema = z.object({
  name: personName,
  email,
  password,
  locale: localeSchema,
});
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'required').max(128, 'tooLong'),
});
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({ token, password });
export const updateProfileSchema = z.object({ name: personName, locale: localeSchema }).partial();
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'required').max(128, 'tooLong'),
  password,
});

export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Day = (typeof DAYS)[number];
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'time');
/** A closing time earlier than the opening time means "after midnight" (Ramadan evenings). */
const period = z
  .object({ open: time, close: time })
  .refine((value) => value.open !== value.close, 'time');
export const openingHoursSchema = z.partialRecord(z.enum(DAYS), z.array(period).max(3, 'time'));
export type OpeningHours = z.infer<typeof openingHoursSchema>;

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'tooLong')
    .transform((value) => value || null)
    .nullable();

/** Contrast between a colour and white text, from 1 to 21 (WCAG). */
export function contrastWithWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}
/** Stored until a business picks a colour. Its pages then use Dowr's own colour, not this one. */
export const DEFAULT_COLOR = '#0b6b57';
/** Used for buttons with white text and for numbers on white: it must stay readable. */
const themeColor = z
  .string()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/, 'invalid')
  .refine((value) => contrastWithWhite(value) >= 4.5, 'colorLight');

/** Customers follow this link, so it may only lead to Google. */
const GOOGLE_HOSTS =
  /^([\w-]+\.)*(google\.(com|fr|tn|com\.tn|dz|co\.ma)|g\.page|goo\.gl|g\.co|share\.google)$/;
const googleReviewUrl = z
  .string()
  .trim()
  .max(500, 'tooLong')
  .transform((value) => value || null)
  .nullable()
  .refine((value) => {
    if (value === null) return true;
    const url = URL.canParse(value) ? new URL(value) : null;
    return url?.protocol === 'https:' && GOOGLE_HOSTS.test(url.hostname);
  }, 'googleUrl');

export const createBusinessSchema = z.object({
  name: z.string().trim().min(2, 'required').max(80, 'tooLong'),
  language: localeSchema,
});
export const updateBusinessSchema = z
  .object({
    name: createBusinessSchema.shape.name,
    address: optionalText(200),
    languages: z
      .array(localeSchema)
      .min(1, 'required')
      .transform((values) => [...new Set(values)]),
    openingHours: openingHoursSchema.nullable(),
    themeColor,
    googleReviewUrl,
    hideBranding: z.boolean(),
  })
  .partial();

/** A business has exactly one owner, so this role can't be given away here. */
export const assignableRoleSchema = z.enum(['MANAGER', 'STAFF']);
export const inviteMemberSchema = z.object({
  name: personName,
  email,
  role: assignableRoleSchema,
});
export const changeRoleSchema = z.object({ role: assignableRoleSchema });

export interface Me {
  id: string;
  name: string;
  email: string | null;
  /** Confirmed by SMS: it can be used to log in. */
  phone: string | null;
  /** False for someone who only logs in with Google. */
  hasPassword: boolean;
  locale: Locale;
  isSuperAdmin: boolean;
  memberships: {
    role: Role;
    business: { id: string; name: string; slug: string; logoUrl: string | null };
  }[];
}
export interface BusinessDetails {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  address: string | null;
  languages: Locale[];
  timezone: string;
  openingHours: OpeningHours | null;
  themeColor: string;
  googleReviewUrl: string | null;
  hideBranding: boolean;
  /** The plan in force now: an expired Pro Ultimate is FREE. */
  plan: Plan;
  planUntil: string | null;
}
export interface MemberSummary {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  /** Invited, but no password chosen yet. */
  pending: boolean;
}
export interface ApiErrorBody {
  error: { code: string; message: string; details: { fields?: Record<string, string> } };
}
