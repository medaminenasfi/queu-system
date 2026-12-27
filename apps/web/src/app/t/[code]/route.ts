import { LOCALES, type ScanResult } from '@dowr/shared';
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
  const response = NextResponse.redirect(new URL(`/${target.join('/')}`, process.env.PUBLIC_URL));
  response.headers.set('cache-control', 'no-store');
  return response;
}
