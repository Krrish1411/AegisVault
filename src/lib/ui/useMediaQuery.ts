import * as React from 'react';

export function useMediaQuery(query: string, fallback: boolean): boolean {
  return React.useSyncExternalStore(
    React.useCallback(
      (onChange) => {
        if (typeof window.matchMedia !== 'function') return () => undefined;
        const media = window.matchMedia(query);
        media.addEventListener('change', onChange);
        return () => media.removeEventListener('change', onChange);
      },
      [query]
    ),
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback),
    () => fallback
  );
}
