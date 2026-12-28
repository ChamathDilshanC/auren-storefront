/**
 * @file use-now.ts
 * @description The current time as React state, refreshed on an interval, for rules that depend
 * on it (a drop opening or ending). It is null while prerendering, where no single time
 * would be right.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/lib
 */

import { useCallback, useSyncExternalStore } from "react";

/**
 * Returns the current time, rounded down to the interval.
 * @param intervalMs - How often to refresh.
 * @returns Milliseconds since the epoch, or null while prerendering.
 */
export function useNow(intervalMs = 30_000): number | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const timer = setInterval(onChange, intervalMs);
      return () => clearInterval(timer);
    },
    [intervalMs],
  );
  return useSyncExternalStore(
    subscribe,
    // Rounded, because React needs the same snapshot until something changes.
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => null,
  );
}
