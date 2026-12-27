'use client';

import { useState } from 'react';

/** Remembers a choice on this device. Only for screens shown after login. */
export function useStored(key: string) {
  const [state, setState] = useState(() => ({ key, value: localStorage.getItem(key) }));
  const value = state.key === key ? state.value : localStorage.getItem(key);
  const store = (next: string) => {
    localStorage.setItem(key, next);
    setState({ key, value: next });
  };
  return [value, store] as const;
}
