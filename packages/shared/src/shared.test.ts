import { describe, expect, it } from 'vitest';
import {
  apiEnvSchema,
  createUrls,
  directionOf,
  effectivePlan,
  isLocale,
  openingHoursSchema,
  hasRoom,
  parseEnv,
  registerSchema,
  updateBusinessSchema,
} from './index.js';

const env = {
  ROOT_DOMAIN: 'example.test',
  PUBLIC_URL: 'https://example.test/',
  APP_URL: 'https://app.example.test',
  ADMIN_URL: 'https://admin.example.test',
  API_URL: 'https://api.example.test',
};
const data = {
  DATABASE_URL: 'postgresql://u:p@h/db',
  REDIS_URL: 'redis://h',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  JOIN_SESSION_SECRET: 'y'.repeat(32),
  SMTP_URL: 'smtp://h',
  MAIL_FROM: 'Dowr <no-reply@example.test>',
  S3_ENDPOINT: 'http://s3',
  S3_BUCKET: 'dowr',
  S3_ACCESS_KEY: 'key',
  S3_SECRET_KEY: 'secret',
};

describe('urls', () => {
  const urls = createUrls(env);
  it('builds every address from the environment', () => {
    expect(urls.entryPoint('AB12CD')).toBe('https://example.test/t/AB12CD');
    expect(urls.app('ar', 'login')).toBe('https://app.example.test/ar/login');
    expect(urls.api('/health')).toBe('https://api.example.test/v1/health');
  });
  it('escapes unsafe characters in codes', () => {
    expect(urls.entryPoint('a/../b')).toBe('https://example.test/t/a%2F..%2Fb');
  });
  it('lists only the web origins', () => {
    expect(urls.webOrigins()).toEqual([
      'https://example.test',
      'https://app.example.test',
      'https://admin.example.test',
    ]);
  });
});

describe('env', () => {
  it('accepts a complete environment and applies defaults', () => {
    expect(parseEnv(apiEnvSchema, { ...env, ...data }).API_PORT).toBe(4100);
  });
  it('names missing and empty variables', () => {
    expect(() => parseEnv(apiEnvSchema, { ...env, ...data, REDIS_URL: '' })).toThrow(/REDIS_URL/);
  });
  it('never prints values', () => {
    const run = () => parseEnv(apiEnvSchema, { ...env, ...data, DATABASE_URL: 'my-secret' });
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).not.toThrow(/my-secret/);
  });
});

describe('locales', () => {
  it('knows the direction of each language', () => {
    expect(directionOf('ar')).toBe('rtl');
    expect(directionOf('fr')).toBe('ltr');
    expect(isLocale('de')).toBe(false);
  });
});

describe('account schemas', () => {
  it('normalises emails', () => {
    const user = {
      name: ' Sami ',
      email: ' Sami@Example.TEST ',
      password: '12345678',
      locale: 'fr',
    };
    expect(registerSchema.parse(user)).toMatchObject({ name: 'Sami', email: 'sami@example.test' });
  });
  it('accepts hours after midnight and refuses impossible times', () => {
    expect(openingHoursSchema.safeParse({ fri: [{ open: '20:00', close: '02:00' }] }).success).toBe(
      true,
    );
    expect(openingHoursSchema.safeParse({ fri: [{ open: '25:00', close: '26:00' }] }).success).toBe(
      false,
    );
    expect(openingHoursSchema.safeParse({ someday: [] }).success).toBe(false);
  });
  it('drops unknown business fields such as the plan', () => {
    expect(updateBusinessSchema.parse({ name: 'Salon', plan: 'PRO' })).toEqual({ name: 'Salon' });
  });
});

describe('plans', () => {
  const now = new Date('2027-01-10T12:00:00Z');
  it('treats an expired plan as free', () => {
    const until = (date: string) => ({ plan: 'PRO' as const, planUntil: new Date(date) });
    expect(effectivePlan(until('2027-01-10T12:00:01Z'), now)).toBe('PRO');
    expect(effectivePlan(until('2027-01-10T12:00:00Z'), now)).toBe('FREE');
    expect(effectivePlan({ plan: 'PRO', planUntil: null }, now)).toBe('PRO');
  });
  it('limits Free and not Pro Ultimate', () => {
    expect(hasRoom('FREE', 'ticketsPerDay', 29)).toBe(true);
    expect(hasRoom('FREE', 'ticketsPerDay', 30)).toBe(false);
    expect(hasRoom('PRO', 'members', 10_000)).toBe(true);
  });
});
