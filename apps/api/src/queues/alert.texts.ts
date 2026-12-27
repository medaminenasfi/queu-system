import type { Locale } from '@dowr/shared';

/** LEAVE: for people who joined online and are still on their way. */
export type AlertType = 'ALMOST' | 'LEAVE' | 'CALLED';
interface Details {
  code: string;
  business: string;
  counter: string | null;
}

/** The number comes first and the name last, because a long name may be cut. */
export const SMS_TEXTS: Record<Locale, Record<AlertType, (details: Details) => string>> = {
  fr: {
    ALMOST: ({ code, business }) => `Votre tour approche, numéro ${code}. ${business}`,
    LEAVE: ({ code, business }) =>
      `Partez maintenant, puis scannez le code sur place. Numéro ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `C'est votre tour ! Numéro ${[code, short(counter)].filter(Boolean).join(', ')}. ${business}`,
  },
  ar: {
    ALMOST: ({ code, business }) => `اقترب دورك، الرقم ${code}. ${business}`,
    LEAVE: ({ code, business }) => `انطلق الآن وامسح الرمز عند الوصول. الرقم ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `حان دورك! الرقم ${[code, short(counter)].filter(Boolean).join('، ')}. ${business}`,
  },
  en: {
    ALMOST: ({ code, business }) => `Your turn is close, number ${code}. ${business}`,
    LEAVE: ({ code, business }) =>
      `Leave now, then scan the code at the door. Number ${code}. ${business}`,
    CALLED: ({ code, business, counter }) =>
      `It's your turn! Number ${[code, short(counter)].filter(Boolean).join(', ')}. ${business}`,
  },
};
const short = (counter: string | null) => counter?.slice(0, 20);

/**
 * WhatsApp only delivers texts that Meta approved before. Their wording is in deploy/README.md;
 * the values are the number (with the counter), then the business.
 */
export const WHATSAPP_TEMPLATES: Record<AlertType, string> = {
  ALMOST: 'dowr_almost',
  LEAVE: 'dowr_leave',
  CALLED: 'dowr_called',
};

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
    LEAVE: ({ code, business }) => ({
      title: 'Partez maintenant',
      body: `${business} : scannez le code sur place. Votre numéro : ${code}`,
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
    LEAVE: ({ code, business }) => ({
      title: 'انطلق الآن',
      body: `${business}: امسح الرمز عند الوصول. رقمك: ${code}`,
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
    LEAVE: ({ code, business }) => ({
      title: 'Leave now',
      body: `${business}: scan the code at the door. Your number: ${code}`,
    }),
    CALLED: ({ code, business, counter }) => ({
      title: "It's your turn!",
      body: [`${business}: number ${code}`, counter].filter(Boolean).join(' → '),
    }),
  },
};
