/**
 * @file use-stored-value.ts
 * @description React access to the storefront's localStorage values (bag, currency) through
 * `useSyncExternalStore`: the server render sees `undefined` (no storage), the browser sees the
 * stored value, and every writer in this tab or another one triggers a re-render.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/lib
 */

import { useSyncExternalStore } from "react";

import { readStorage, writeStorage } from "@/lib/lookbook/bag-store";

/** Dispatched on `window` after a same-tab write (the `storage` event only fires in other tabs). */
const SYNC_EVENT = "auren:storage";

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SYNC_EVENT, callback);
  };
}

/**
 * Reads a stored string and follows its changes.
 * @param key - localStorage key (see `STORAGE_KEYS`).
 * @returns `undefined` before hydration, then the stored string or null.
 */
export function useStoredValue(key: string): string | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => readStorage(key),
    () => undefined,
  );
}

/**
 * Writes a stored string and notifies every {@link useStoredValue} reader in this tab.
 * @param key - localStorage key.
 * @param value - Value to store.
 */
export function writeStoredValue(key: string, value: string): void {
  writeStorage(key, value);
  window.dispatchEvent(new Event(SYNC_EVENT));
}
