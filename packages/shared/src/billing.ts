import { z } from 'zod';
import type { Plan } from './plans.js';

/** Paying for a year costs ten months. */
export const YEAR_IN_MONTHS_PAID = 10;
/** In millimes (1 TND = 1000), so amounts are always whole numbers. */
export const priceOf = (monthly: number, months: 1 | 12) =>
  months === 12 ? monthly * YEAR_IN_MONTHS_PAID : monthly;

export const startPaymentSchema = z.object({ months: z.literal([1, 12]) });

/** 31 January plus one month is the last day of February. */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

/** What the owner sees. Amounts are text, in TND: "49.000". */
export interface BillingDetails {
  /** Null when paying online is off, or when the plan has no end date to extend. */
  prices: { month: string; year: string } | null;
  /** Started, and not confirmed by the payment service yet. */
  pending: { url: string; amountTnd: string } | null;
  changes: {
    id: string;
    plan: Plan;
    validUntil: string | null;
    amountTnd: string | null;
    createdAt: string;
  }[];
}
