import { JOIN_COOKIE, JOIN_SECONDS, LOCALES, type ScanResult } from '@dowr/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { pickLocale } from '@/lib/pick-locale';
import { serverApi } from '@/lib/server-api';

/** Printed on every QR code and NFC tag: leads wherever the business decided. */
export async function GET(request: NextRequest, { params }: RouteContext<'/t/[code]'>) {
  const { code } = await params;
  const path = `/public/entry-points/${encodeURIComponent(code)}/scan`;
  const scan = await serverApi<ScanResult>(path, request.headers, 'POST');
  const language = request.headers.get('accept-language');
  const target = scan
    ? [
        pickLocale(language, scan.languages),
        'q',
        scan.slug,
        ...(scan.targetId ? [scan.targetId] : []),
      ]
    : [pickLocale(language, [...LOCALES]), 'unknown-code'];
  const site = new URL(process.env.PUBLIC_URL!);
  const response = NextResponse.redirect(new URL(`/${target.join('/')}`, site));
  if (scan) {
    response.cookies.set(JOIN_COOKIE, scan.joinToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: site.protocol === 'https:',
      path: '/',
      maxAge: JOIN_SECONDS,
    });
  }
  response.headers.set('cache-control', 'no-store');
  return response;
}
