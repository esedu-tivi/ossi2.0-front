// State remembered in the browser tab (sessionStorage), e.g. a list's search: returning to the
// list shows what was just searched. The login is per tab too, so this matches it. Storage may
// be unavailable (private mode, blocked site data); the state then just is not remembered.
import { useEffect, useState } from 'react';

const PREFIX = 'ossi:';

function read<T>(key: string, initial: T): T {
  try {
    const stored = sessionStorage.getItem(PREFIX + key);
    return stored === null ? initial : (JSON.parse(stored) as T);
  } catch {
    return initial;
  }
}

/** Like useState; without a key nothing is remembered. */
export function useRememberedState<T>(key: string | undefined, initial: T) {
  const [value, setValue] = useState<T>(() => (key ? read(key, initial) : initial));

  useEffect(() => {
    if (!key) return;
    try {
      sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      // Not remembered.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
