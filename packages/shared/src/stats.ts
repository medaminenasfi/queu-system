import { z } from 'zod';
import { DEFAULT_LOCALE, LOCALES } from './locales.js';
import type { LocalizedText } from './queues.js';

export const STATS_RANGES = { today: 1, '7d': 7, '30d': 30 } as const;
export type StatsRange = keyof typeof STATS_RANGES;
export const statsQuerySchema = z.object({
  range: z.enum(Object.keys(STATS_RANGES) as [StatsRange, ...StatsRange[]]).default('today'),
  /** Empty: all branches. */
  branch: z.string().max(40).optional(),
});
export const exportQuerySchema = statsQuerySchema.extend({
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
});

/** Which kind of phone joined: shows how many turns are missed without SMS. */
export const PLATFORMS = ['IOS', 'ANDROID', 'OTHER'] as const;
export type Platform = (typeof PLATFORMS)[number];

export interface StatsOverview {
  served: number;
  /** Null when the plan doesn't include statistics. */
  details: {
    tickets: number;
    /** From joining to the call, in minutes. Null: nobody was called. */
    waitMinutes: number | null;
    noShows: number;
    /** 0 to 1, among people who were called and are finished. Null: nobody yet. */
    noShowRate: number | null;
    left: number;
    platforms: { platform: Platform; tickets: number; noShows: number }[];
  } | null;
}
/** One entry per day, oldest first, days without customers included. */
export type StatsDay = { date: string; served: number; waitMinutes: number | null };
/** People who joined, by weekday (0 = Monday) and local hour. Empty hours are left out. */
export type StatsHour = { day: number; hour: number; tickets: number };

/** Work of one person, or of the automatic calls when `name` is empty. */
export interface StaffStats {
  id: string | null;
  name: string | null;
  served: number;
  noShows: number;
  /** Average time with a customer, in minutes. */
  serviceMinutes: number | null;
}

export const feedbackSchema = z
  .object({
    rating: z.number().int().min(1).max(5).nullable().default(null),
    comment: z
      .string()
      .trim()
      .max(1000, 'tooLong')
      .nullish()
      .transform((value) => value || null),
  })
  .refine(({ rating, comment }) => rating !== null || comment !== null, {
    path: ['comment'],
    message: 'required',
  });
export interface FeedbackItem {
  id: string;
  rating: number | null;
  comment: string | null;
  service: LocalizedText;
  createdAt: string;
}
