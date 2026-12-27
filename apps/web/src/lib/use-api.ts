'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

/** Loads data for a screen; nothing while `path` is null. `reload` keeps the old data visible until the new data arrives. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ApiError }>({ path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let current = true;
    api<T>(path)
      .then((data) => current && setState({ path, data }))
      .catch((error: ApiError) => current && setState({ path, error }));
    return () => {
      current = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const fresh = state.path === path ? state : { path };
  return { data: fresh.data, error: fresh.error, reload };
}
