'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

/** Loads data for a screen. `reload` keeps the old data visible until the new data arrives. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: ApiError }>({ path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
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
