import type { ApiErrorBody } from '@dowr/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(code);
  }
}

type Options = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown };

async function send(path: string, { method = 'GET', body }: Options) {
  const isFile = body instanceof FormData;
  try {
    return await fetch(`/api/v1${path}`, {
      method,
      headers: body && !isFile ? { 'content-type': 'application/json' } : undefined,
      body: isFile ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'OFFLINE');
  }
}

let refreshing: Promise<boolean> | null = null;
/** Several requests may fail together: they share one refresh. */
function refreshSession() {
  refreshing ??= send('/auth/refresh', { method: 'POST' })
    // 409: another tab has just refreshed, so the new cookie is already there
    .then((response) => response.ok || response.status === 409)
    .finally(() => (refreshing = null));
  return refreshing;
}

async function request(path: string, options: Options = {}) {
  let response = await send(path, options);
  if (response.status === 401 && !path.startsWith('/auth/') && (await refreshSession())) {
    response = await send(path, options);
  }
  if (response.ok) return response;
  const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
  const error = body?.error;
  throw new ApiError(response.status, error?.code ?? 'INTERNAL', error?.details.fields);
}

export async function api<T = void>(path: string, options: Options = {}): Promise<T> {
  const response = await request(path, options);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** Saves a file from the API. A plain link would fail once the short login has expired. */
export async function download(path: string, name: string) {
  const url = URL.createObjectURL(await (await request(path)).blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
