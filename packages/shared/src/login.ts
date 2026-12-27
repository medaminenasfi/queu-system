import { z } from 'zod';
import { phoneSchema } from './queues.js';

const phone = phoneSchema.pipe(z.string('required'));
const code = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'code');

export const phoneCodeSchema = z.object({ phone });
export const phoneLoginSchema = z.object({ phone, code });
