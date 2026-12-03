'use client';

import { useCallback, useEffect, useState } from 'react';

export const ACTIVE_TAB_STORAGE_KEY = 'sms_active_tab';
export const SUBTAB_STORAGE_KEYS = [
  'sms_subtab_academics',
  'sms_subtab_reports',
  'sms_subtab_subject_config'
] as const;

export function clearPersistedTabState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_TAB_STORAGE_KEY);
    for (const key of SUBTAB_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has('tab')) {
      url.searchParams.delete('tab');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch {}
}

/**
 * Persists a component's active sub-tab in localStorage while preserving SSR hydration safety.
 * Pass a stable module-level tuple for `validTabs`.
 */
export function usePersistedTab<T extends string>(
  storageKey: string,
  validTabs: readonly T[],
  defaultTab: T
): [T, (tab: T) => void] {
  const [tab, setTabState] = useState<T>(defaultTab);

  useEffect(() => {
    Promise.resolve().then(() => {
      if (typeof window === 'undefined') return;
      try {
        const saved = localStorage.getItem(storageKey) as T | null;
        if (saved && validTabs.includes(saved)) {
          setTabState(saved);
        }
      } catch {}
    });
  }, [storageKey, validTabs]);

  const setTab = useCallback(
    (next: T) => {
      if (!validTabs.includes(next)) return;
      setTabState(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(storageKey, next);
        } catch {}
      }
    },
    [storageKey, validTabs]
  );

  return [tab, setTab];
}
