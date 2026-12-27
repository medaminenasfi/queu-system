import type { Locale } from '@dowr/shared';

export type AlertType = 'ALMOST' | 'CALLED';
interface Details {
  code: string;
  business: string;
  counter: string | null;
}

/** Short: phones cut long notifications. Also used for SMS. */
export const ALERT_TEXTS: Record<
  Locale,
  Record<AlertType, (details: Details) => { title: string; body: string }>
> = {
  fr: {
    ALMOST: ({ code, business }) => ({
      title: 'Bientôt votre tour',
      body: `${business} : rapprochez-vous. Votre numéro : ${code}`,
    }),
    CALLED: ({ code, business, counter }) => ({
      title: "C'est votre tour !",
      body: [`${business} : numéro ${code}`, counter].filter(Boolean).join(' → '),
    }),
  },
  ar: {
    ALMOST: ({ code, business }) => ({
      title: 'اقترب دورك',
      body: `${business}: اقترب من المكان. رقمك: ${code}`,
    }),
    CALLED: ({ code, business, counter }) => ({
      title: 'حان دورك!',
      body: [`${business}: الرقم ${code}`, counter].filter(Boolean).join(' ← '),
    }),
  },
  en: {
    ALMOST: ({ code, business }) => ({
      title: 'Almost your turn',
      body: `${business}: come closer. Your number: ${code}`,
    }),
    CALLED: ({ code, business, counter }) => ({
      title: "It's your turn!",
      body: [`${business}: number ${code}`, counter].filter(Boolean).join(' → '),
    }),
  },
};
