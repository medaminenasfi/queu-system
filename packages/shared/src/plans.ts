import { z } from 'zod';

export const PLANS = ['FREE', 'PRO'] as const;
/** PRO is shown to customers as "Pro Ultimate". */
export type Plan = (typeof PLANS)[number];

/** The only place where plan limits are defined. `null` means unlimited. */
export const PLAN_LIMITS = {
  FREE: { queues: 1, services: 1, counters: 1, members: 1, branches: 1, ticketsPerDay: 30 },
  PRO: {
    queues: null,
    services: null,
    counters: null,
    members: null,
    branches: null,
    ticketsPerDay: null,
  },
} as const satisfies Record<Plan, Record<string, number | null>>;
export type LimitedResource = keyof (typeof PLAN_LIMITS)['FREE'];

/** Features sold with Pro Ultimate. Only list what is built. */
export const PRO_FEATURES = [
  'maxSize',
  'autoClose',
  'choosePerson',
  'question',
  'waitingMessage',
  'delay',
  'push',
  'notes',
  'display',
  'statistics',
  'thanks',
  'colors',
  'sms',
  'priority',
  'transfer',
  'remote',
  'location',
  'whatsapp',
  'branding',
] as const;
export type ProFeature = (typeof PRO_FEATURES)[number];

export function hasFeature(plan: Plan, feature: ProFeature): boolean {
  return plan === 'PRO' && PRO_FEATURES.includes(feature);
}

export function effectivePlan(
  business: { plan: Plan; planUntil: Date | null },
  now = new Date(),
): Plan {
  return business.planUntil && business.planUntil <= now ? 'FREE' : business.plan;
}

/** Can one more be added when `used` already exist? */
export function hasRoom(plan: Plan, resource: LimitedResource, used: number) {
  const limit = PLAN_LIMITS[plan][resource];
  return limit === null || used < limit;
}

export const changePlanSchema = z.object({
  plan: z.enum(PLANS),
  /** Empty: no end date. */
  validUntil: z.iso.datetime().nullable(),
  /** Text, never a float: "49.000" */
  amountTnd: z
    .string()
    .regex(/^\d{1,7}(\.\d{1,3})?$/, 'amount')
    .nullable(),
  note: z.string().trim().max(300, 'tooLong').nullable(),
});

/** How much of each limit is used now. */
export type PlanUsage = Record<LimitedResource, number>;

export interface AdminBusiness {
  id: string;
  name: string;
  slug: string;
  ownerEmail: string | null;
  members: number;
  plan: Plan;
  planUntil: string | null;
  smsCredits: number;
  createdAt: string;
}
export interface PlanChangeSummary {
  id: string;
  plan: Plan;
  validUntil: string | null;
  amountTnd: string | null;
  note: string | null;
  createdAt: string;
}
