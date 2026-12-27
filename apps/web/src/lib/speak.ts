import type { Locale } from '@dowr/shared';

const TEXTS: Record<Locale, (code: string, counter: string) => string> = {
  fr: (code, counter) => `Numéro ${code}, ${counter}`,
  ar: (code, counter) => `الرقم ${code}، ${counter}`,
  en: (code, counter) => `Number ${code}, ${counter}`,
};

const voiceFor = (locale: Locale) =>
  globalThis.speechSynthesis
    ?.getVoices()
    .find(({ lang }) => lang.toLowerCase().split(/[-_]/)[0] === locale);

/** Languages this device can't speak. Another voice would make the text impossible to understand. */
export const missingVoices = (locales: Locale[]) => locales.filter((locale) => !voiceFor(locale));

/** Reads a call out in each language. Calls wait for each other. */
export function announce(code: string, counter: string, locales: Locale[]) {
  for (const locale of locales) {
    const voice = voiceFor(locale);
    if (!voice) continue;
    // "A12" is read letter by letter, then the number
    const spoken = code.replace(/^([A-Z]+)(?=\d)/, (letters) => `${[...letters].join(' ')} `);
    const utterance = new SpeechSynthesisUtterance(TEXTS[locale](spoken, counter));
    Object.assign(utterance, { voice, lang: voice.lang, rate: 0.9 });
    speechSynthesis.speak(utterance);
  }
}
