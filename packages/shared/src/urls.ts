import type { UrlEnv } from './env.js';
import type { Locale } from './locales.js';

function join(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/** The only place where addresses are built. */
export function createUrls(env: UrlEnv) {
  return {
    home: (locale: Locale) => join(env.PUBLIC_URL, locale),
    /** Printed on QR codes and written to NFC tags: must never change shape. */
    entryPoint: (code: string) => join(env.PUBLIC_URL, `t/${encodeURIComponent(code)}`),
    /** Shared online by the business. */
    business: (slug: string) => join(env.PUBLIC_URL, `q/${slug}`),
    ticket: (locale: Locale, token: string) => join(env.PUBLIC_URL, `${locale}/ticket/${token}`),
    /** The key stays after the #, so it never reaches a server log. */
    display: (locale: Locale, key: string) => join(env.PUBLIC_URL, `${locale}/display#${key}`),
    app: (locale: Locale, path = '') => join(env.APP_URL, `${locale}/${path}`),
    admin: (locale: Locale, path = '') => join(env.ADMIN_URL, `${locale}/${path}`),
    api: (path: string) => join(env.API_URL, `v1/${path.replace(/^\/+/, '')}`),
    /** The API on the app's own host, where the login cookies are. */
    appApi: (path: string) => join(env.APP_URL, `api/v1/${path}`),
    /** Where browsers open the WebSocket. */
    realtime: () => new URL(env.API_URL).origin,
    /** Browser origins allowed to talk to the API. */
    webOrigins: () =>
      [env.PUBLIC_URL, env.APP_URL, env.ADMIN_URL].map((url) => new URL(url).origin),
  };
}

export type Urls = ReturnType<typeof createUrls>;
