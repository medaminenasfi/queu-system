import createMiddleware from 'next-intl/middleware';
import { type NextRequest, NextResponse } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);
const AREAS = ['app', 'admin'];
/** Convenient links from the public site into the app. */
const APP_LINKS = ['login', 'register'];
/** Public pages that exist on every host, because the app links to them. */
const SITE_LINKS = ['privacy', 'terms', 'pricing'];

/**
 * One Next.js app serves three hosts:
 *   example.com/fr        → app/[locale]
 *   app.example.com/fr    → app/[locale]/app
 *   admin.example.com/fr  → app/[locale]/admin
 * The browser reaches the API through /api on the same host, so cookies stay first-party.
 * In production Nginx answers /api before Next.js.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname.startsWith('/api/')) {
    return NextResponse.rewrite(new URL(pathname.slice('/api'.length) + search, apiUrl()));
  }

  const response = intl(request);
  if (response.headers.has('location')) return response;

  const [, locale, ...rest] = pathname.split('/');
  const host = request.headers.get('host');
  const area = AREAS.find((name) => host === new URL(env(`${name.toUpperCase()}_URL`)).host);
  const url = request.nextUrl.clone();
  // Served here too: a redirect between two hosts of the same server becomes a loop
  if (SITE_LINKS.includes(rest[0] ?? '')) return response;
  if (area) {
    url.pathname = `/${locale}/${[area, ...rest].join('/')}`;
    return NextResponse.rewrite(url, { headers: response.headers });
  }
  if (APP_LINKS.includes(rest[0] ?? '')) {
    return NextResponse.redirect(new URL(pathname + search, env('APP_URL')));
  }
  if (AREAS.includes(rest[0] ?? '')) {
    url.pathname = `/${locale}/not-found`;
    return NextResponse.rewrite(url);
  }
  return response;
}

/** Inside Docker the API has a private address. */
const apiUrl = () => process.env.API_INTERNAL_URL || env('API_URL');

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const config = {
  // Everything except short links, Next.js files and static files
  matcher: ['/api/:path*', '/((?!t/|_next|.*\\..*).*)'],
};
