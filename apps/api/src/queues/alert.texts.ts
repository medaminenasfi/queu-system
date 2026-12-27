import type { Locale } from '@dowr/shared';

export type AlertType = 'ALMOST' | 'CALLED';
interface Details {
  code: string;
  business: string;
  counter: string | null;
}

/** The number comes first and the name last, because a long name may be cut. */
export const SMS_TEXTS: Record<Locale, Record<AlertType, (details: Details) => string>> = {
  fr: {
    ALMOST: ({ code, business }) => `Votre tour approche, numéro ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `C'est votre tour ! Numéro ${[code, short(counter)].filter(Boolean).join(', ')}. ${business}`,
  },
  ar: {
    ALMOST: ({ code, business }) => `اقترب دورك، الرقم ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `حان دورك! الرقم ${[code, short(counter)].filter(Boolean).join('، ')}. ${business}`,
  },
  en: {
    ALMOST: ({ code, business }) => `Your turn is close, number ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `It's your turn! Number ${[code, short(counter)].filter(Boolean).join(', ')}. ${business}`,
  },
};
const short = (counter: string | null) => counter?.slice(0, 20);

/** Short: phones cut long notifications. */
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
