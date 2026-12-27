import { describe, expect, it } from 'vitest';
import {
  closedBetween,
  normalizePhone,
  localize,
  serviceDateOf,
  updateQueueSchema,
} from './index.js';

const TUNIS = 'Africa/Tunis'; // UTC+1 all year
const day = (date: Date) => date.toISOString().slice(0, 10);

describe('service date', () => {
  it('changes at local midnight, not UTC midnight', () => {
    expect(day(serviceDateOf(new Date('2027-01-10T22:59:59Z'), TUNIS, null))).toBe('2027-01-10');
    expect(day(serviceDateOf(new Date('2027-01-10T23:00:00Z'), TUNIS, null))).toBe('2027-01-11');
  });
  it('waits for closing time when yesterday ends after midnight', () => {
    // Sunday 10 January 2027, open until 01:30 on Monday
    const hours = { sun: [{ open: '20:00', close: '01:30' }] };
    expect(day(serviceDateOf(new Date('2027-01-11T00:29:00Z'), TUNIS, hours))).toBe('2027-01-10');
    expect(day(serviceDateOf(new Date('2027-01-11T00:30:00Z'), TUNIS, hours))).toBe('2027-01-11');
    const early = { sun: [{ open: '08:00', close: '18:00' }] };
    expect(day(serviceDateOf(new Date('2027-01-10T23:10:00Z'), TUNIS, early))).toBe('2027-01-11');
  });
  it('follows summer time elsewhere', () => {
    expect(day(serviceDateOf(new Date('2027-07-01T22:30:00Z'), 'Europe/Paris', null))).toBe(
      '2027-07-02',
    );
  });
});

describe('closing time', () => {
  // Monday 11 January 2027, with a lunch break
  const hours = {
    mon: [
      { open: '09:00', close: '13:00' },
      { open: '15:00', close: '19:00' },
    ],
  };
  const passed = (from: string, to: string) =>
    closedBetween(new Date(from), new Date(to), TUNIS, hours);
  it('passes once a day, not at the lunch break', () => {
    expect(passed('2027-01-11T08:00:00Z', '2027-01-11T12:30:00Z')).toBe(false);
    expect(passed('2027-01-11T08:00:00Z', '2027-01-11T17:59:59Z')).toBe(false);
    expect(passed('2027-01-11T08:00:00Z', '2027-01-11T18:00:00Z')).toBe(true);
  });
  it('leaves a queue alone when it was reopened after closing', () => {
    expect(passed('2027-01-11T18:05:00Z', '2027-01-11T20:00:00Z')).toBe(false);
    expect(passed('2027-01-11T18:05:00Z', '2027-01-20T20:00:00Z')).toBe(true);
  });
});

describe('queue inputs', () => {
  it('normalises phone numbers', () => {
    expect(normalizePhone('20 123 456')).toBe('+21620123456');
    expect(normalizePhone('00216 20-123-456')).toBe('+21620123456');
    expect(normalizePhone('+33 6 12 34 56 78')).toBe('+33612345678');
    expect(normalizePhone('1234')).toBeNull();
    expect(normalizePhone('call me')).toBeNull();
  });
  it('falls back to a language the business wrote', () => {
    expect(localize({ ar: 'حلاقة', fr: 'Coupe' }, 'ar')).toBe('حلاقة');
    expect(localize({ fr: 'Coupe' }, 'en')).toBe('Coupe');
    expect(localize(null, 'en')).toBe('');
  });
  it('treats empty texts as none, and refuses an empty name', () => {
    expect(updateQueueSchema.parse({ question: { fr: ' ' } })).toEqual({ question: null });
    expect(updateQueueSchema.safeParse({ name: { fr: '' } }).success).toBe(false);
  });
});
