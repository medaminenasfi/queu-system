import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

export const urlEnvSchema = z.object({
  ROOT_DOMAIN: z.string().min(1),
  PUBLIC_URL: z.url(),
  APP_URL: z.url(),
  ADMIN_URL: z.url(),
  API_URL: z.url(),
});

export const apiEnvSchema = urlEnvSchema.extend({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: port.default(4100),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JOIN_SESSION_SECRET: z.string().min(32),
  SMTP_URL: z.url(),
  MAIL_FROM: z.string().min(3),
  S3_ENDPOINT: z.url(),
  S3_BUCKET: z.string().min(3),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  /** Without these two, web push is off. */
  VAPID_PUBLIC_KEY: z.string().min(80).optional(),
  VAPID_PRIVATE_KEY: z.string().min(40).optional(),
  /** Without this address, SMS is off (in development they arrive in the local inbox). */
  SMS_GATEWAY_URL: z.url().optional(),
  SMS_GATEWAY_TOKEN: z.string().min(1).optional(),
  SMS_SENDER: z.string().max(11).default('Dowr'),
  /** Without these two, WhatsApp is off (in development messages arrive in the local inbox). */
  WHATSAPP_API_URL: z.url().optional(),
  WHATSAPP_TOKEN: z.string().min(1).optional(),
  SENTRY_DSN: z.url().optional(),
});

export type UrlEnv = z.infer<typeof urlEnvSchema>;
export type ApiEnv = z.infer<typeof apiEnvSchema>;

/** Names the invalid variables without ever printing their values. */
export function parseEnv<S extends z.ZodType>(
  schema: S,
  source: Record<string, string | undefined>,
): z.infer<S> {
  // An empty line in .env means "not set"
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Missing or invalid environment variables: ${names.join(', ')}`);
  }
  return result.data;
}
