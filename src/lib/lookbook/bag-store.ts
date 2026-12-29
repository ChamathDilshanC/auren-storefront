/**
 * @file bag-store.ts
 * @description Observable shopping-bag state persisted to localStorage. Persistence is
 * best-effort: storage can be unavailable (private browsing, quota) and the bag still works.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import type { Product } from "@/lib/catalog/types";

import { addLine, type BagLine, parseStoredBag, removeLine, setLineQty } from "./bag";
import { STORAGE_KEYS } from "./constants";

/** Bag lines with change notification. */
export class BagStore {
  private lines: BagLine[];
  private readonly listeners = new Set<() => void>();

  /**
   * Restores the persisted bag, dropping lines whose product or size no longer exists.
   * @param products - Published products by id.
   */
  constructor(products: ReadonlyMap<string, Pick<Product, "sizes">>) {
    this.lines = parseStoredBag(readStorage(STORAGE_KEYS.bag), products);
  }

  /** Current lines (do not mutate). */
  get all(): readonly BagLine[] {
    return this.lines;
  }

  add(productId: string, size: string, qty = 1): void {
    this.commit(addLine(this.lines, productId, size, qty));
  }

  setQty(productId: string, size: string, qty: number): void {
    this.commit(setLineQty(this.lines, productId, size, qty));
  }

  remove(productId: string, size: string): void {
    this.commit(removeLine(this.lines, productId, size));
  }

  /**
   * Registers a change listener.
   * @param listener - Called after every change.
   * @returns A function that unregisters the listener.
   */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private commit(next: BagLine[]): void {
    this.lines = next;
    writeStorage(STORAGE_KEYS.bag, JSON.stringify(next));
    for (const listener of this.listeners) listener();
  }
}

/**
 * Reads a localStorage value, tolerating unavailable storage.
 * @param key - Storage key.
 * @returns The stored string or null.
 */
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Writes a localStorage value, tolerating unavailable storage.
 * @param key - Storage key.
 * @param value - Value to store.
 */
export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage is optional: the in-memory state remains the source of truth for this visit.
  }
}
