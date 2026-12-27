import { z } from 'zod';

/** One credit pays for one SMS or one WhatsApp message. Below this number the owner sees a warning. */
export const LOW_CREDITS = 20;
export const CREDIT_REASONS = ['PACK', 'CORRECTION', 'SMS', 'WHATSAPP', 'REFUND'] as const;
export type CreditReason = (typeof CREDIT_REASONS)[number];

export const addCreditsSchema = z.object({
  /** Negative to correct a mistake. The balance never goes below zero. */
  credits: z.coerce
    .number('credits')
    .int('credits')
    .min(-100_000, 'credits')
    .max(100_000, 'credits')
    .refine((value) => value !== 0, 'credits'),
  /** Text, never a float: "49.000" */
  amountTnd: z
    .string()
    .regex(/^\d{1,7}(\.\d{1,3})?$/, 'amount')
    .nullable(),
  note: z.string().trim().max(300, 'tooLong').nullable(),
});

export interface CreditEntrySummary {
  id: string;
  delta: number;
  balance: number;
  reason: CreditReason;
  createdAt: string;
}
export interface CreditDetails {
  balance: number;
  /** An SMS or WhatsApp service is connected to Dowr. */
  available: boolean;
  /** At least one queue sends messages. */
  inUse: boolean;
  entries: CreditEntrySummary[];
}
