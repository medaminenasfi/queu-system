import { z } from 'zod';
import type { PublicBusiness } from './entry-points.js';
import type { LocalizedText, QueueState } from './queues.js';

export const displaySessionSchema = z.object({ key: z.string().regex(/^[\w-]{43}$/) });

/** What the TV shows. Numbers and counters only: never a name, phone, note or answer. */
export interface DisplayState {
  business: PublicBusiness;
  name: LocalizedText;
  state: QueueState;
  counters: { id: string; label: string; code: string | null; calledAt: string | null }[];
  next: string[];
  waiting: number;
}
export interface DisplayDetails {
  display: DisplayState;
  /** Secret name of the live room. Changes when the TV link is replaced. */
  room: string;
  realtimeUrl: string;
}
/** How many of the next numbers fit on the screen. */
export const DISPLAY_NEXT = 6;
