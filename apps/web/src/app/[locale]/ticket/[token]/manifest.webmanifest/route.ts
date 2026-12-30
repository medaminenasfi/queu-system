import { BRAND } from '@dowr/shared';

/**
 * Lets an iPhone add this ticket to the Home Screen: the only way to get notifications there.
 * It must open the same ticket again.
 */
export async function GET(
  _: Request,
  { params }: RouteContext<'/[locale]/ticket/[token]/manifest.webmanifest'>,
) {
  const { locale, token } = await params;
  const url = `/${locale}/ticket/${encodeURIComponent(token)}`;
  return Response.json(
    {
      name: 'Dowr',
      short_name: 'Dowr',
      id: url,
      start_url: url,
      scope: '/',
      display: 'standalone',
      background_color: BRAND.background,
      theme_color: BRAND.primary,
      icons: [192, 512].map((size) => ({
        src: `/icon-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
      })),
    },
    { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'no-store' } },
  );
}
