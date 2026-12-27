import { LOCALES } from '@dowr/shared';
import { describe, expect, it } from 'vitest';
import { SMS_TEXTS } from '../queues/alert.texts.js';
import { fitSms, smsFits } from './sms.text.js';

const NAMES = [
  'Salon Karim',
  'Pharmacie de l’Étoile du Nord et de la République',
  'مخبر النور للتحاليل الطبية بصفاقس الجنوبية',
  'x'.repeat(80),
];

describe('SMS text', () => {
  it.each(LOCALES)('always fits in one SMS and keeps the number (%s)', (locale) => {
    for (const type of ['ALMOST', 'CALLED'] as const) {
      for (const business of NAMES) {
        const details = { code: 'AB128', counter: 'Fauteuil près de l’entrée' };
        const text = fitSms(business, (name) =>
          SMS_TEXTS[locale][type]({ ...details, business: name }),
        );
        expect(smsFits(text), text).toBe(true);
        expect(text).toContain('AB128');
      }
    }
  });
  it('writes a normal French text in full', () => {
    const text = SMS_TEXTS.fr.CALLED({ code: '14', business: 'Salon Karim', counter: 'Chaise 1' });
    expect(fitSms('Salon Karim', () => text)).toBe(
      "C'est votre tour ! Numéro 14, Chaise 1. Salon Karim",
    );
  });
});
