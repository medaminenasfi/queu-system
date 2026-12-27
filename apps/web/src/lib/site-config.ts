import 'server-only';
import { connection } from 'next/server';

/** What Dowr charges and how to reach it. Read at run time, so it can change without a new build. */
export interface SiteConfig {
  /** Pro Ultimate, in TND per month. Null until the price is decided. */
  proPrice: number | null;
  email: string | null;
  /** Digits only, with the country code. */
  whatsapp: string | null;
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
    operator: process.env.OPERATOR_NAME || 'Dowr',
  };
}
