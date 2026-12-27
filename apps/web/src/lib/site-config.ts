import 'server-only';
import { connection } from 'next/server';

/** What Dowr charges and how to reach it. Read at run time, so it can change without a new build. */
export interface SiteConfig {
  /** Pro Ultimate, in TND per month. Null until the price is decided. */
  proPrice: number | null;
  email: string | null;
  /** Digits only, with the country code. */
  whatsapp: string | null;
  /** Dowr is connected to a service that sends these messages. */
  sms: boolean;
  whatsappAlerts: boolean;
  /** "Continue with Google" is set up. */
  google: boolean;
  /** Who runs the service, for the legal pages. */
  operator: string;
}

export async function siteConfig(): Promise<SiteConfig> {
  await connection();
  const price = Number(process.env.PRO_PRICE_TND);
  return {
    proPrice: price > 0 ? price : null,
    email: process.env.CONTACT_EMAIL || null,
    whatsapp: process.env.CONTACT_WHATSAPP?.replace(/\D/g, '') || null,
    sms: Boolean(process.env.SMS_ENABLED),
    whatsappAlerts: Boolean(process.env.WHATSAPP_ENABLED),
    google: Boolean(process.env.GOOGLE_ENABLED),
    operator: process.env.OPERATOR_NAME || 'Dowr',
  };
}
