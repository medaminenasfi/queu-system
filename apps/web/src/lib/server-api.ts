import 'server-only';

/** Calls the API from the server, with the visitor's cookies, and their address for rate limits. */
export async function serverApi<T>(
  path: string,
  request: Headers,
  method: 'GET' | 'POST' = 'GET',
): Promise<T | null> {
  const ip = request.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  const cookie = request.get('cookie');
  const base = process.env.API_INTERNAL_URL || process.env.API_URL;
  const response = await fetch(`${base}/v1${path}`, {
    method,
    headers: { ...(ip && { 'x-forwarded-for': ip }), ...(cookie && { cookie }) },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`API answered ${response.status}`);
  return (await response.json()) as T;
}
