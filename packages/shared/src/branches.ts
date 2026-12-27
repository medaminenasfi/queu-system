import { z } from 'zod';
import { type OpeningHours, openingHoursSchema, optionalText } from './accounts.js';

const location = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};
/** Where the customer's phone says it is. Used once, never stored. */
export const visitorLocationSchema = z.object({
  ...location,
  /** Radius of uncertainty, in metres. */
  accuracy: z.number().min(0),
});
export type VisitorLocation = z.infer<typeof visitorLocationSchema>;

export const createBranchSchema = z.object({
  name: z.string().trim().min(1, 'required').max(80, 'tooLong'),
  address: optionalText(200).default(null),
});
export const updateBranchSchema = z
  .object({
    name: createBranchSchema.shape.name,
    address: optionalText(200),
    /** Empty: the same as the business. */
    openingHours: openingHoursSchema.nullable(),
    location: z.object(location).nullable(),
  })
  .partial();

export interface BranchSummary {
  id: string;
  name: string;
  /** Empty: the business's own address and hours. */
  address: string | null;
  openingHours: OpeningHours | null;
  location: { latitude: number; longitude: number } | null;
  queues: number;
}

/** Phones are often wrong by this much indoors. */
const MAX_DOUBT = 100;
const EARTH = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Metres between two points, in a straight line. */
export function distance(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const half = (from: number, to: number) => Math.sin(radians(to - from) / 2) ** 2;
  const h =
    half(a.latitude, b.latitude) +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * half(a.longitude, b.longitude);
  return 2 * EARTH * Math.asin(Math.sqrt(h));
}
/** The doubt goes to the customer. */
export const isNear = (
  shop: { latitude: number; longitude: number },
  visitor: VisitorLocation,
  maxMetres: number,
) => distance(shop, visitor) - Math.min(visitor.accuracy, MAX_DOUBT) <= maxMetres;
