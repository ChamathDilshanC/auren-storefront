/**
 * @file host.ts
 * @description The narrow interface the engine exposes to its panels and widgets, so feature
 * modules depend on capabilities rather than on the engine class itself.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import type { LineIssue, LineLimit, Sale } from "@/lib/catalog/availability";
import type { Catalog, Look, Product } from "@/lib/catalog/types";

import type { Motion } from "./dom";

/** Tone of a lookbook notification: confirmations are `success`, everything else `info`. */
export type ToastTone = "success" | "info";

/** Capabilities shared with the lookbook's feature modules. */
export interface LookbookHost {
  readonly root: HTMLElement;
  readonly catalog: Catalog;
  readonly motion: Motion;
  /** Aborted when the engine is destroyed; pass it to every listener. */
  readonly signal: AbortSignal;
  /** Runs `callback` after `ms` unless the engine is destroyed first. */
  later(callback: () => void, ms: number): void;
  /** A price span (`[data-usd]`) rendered in the active currency; it follows currency changes. */
  price(usd: number): HTMLSpanElement;
  /** The look that owns a product, with its index in display order. */
  lookOf(product: Product): { look: Look; index: number };
  /** Index of the look on screen. */
  currentIndex(): number;
  /** Navigates to a look; resolves when the transition has finished (immediately if ignored). */
  go(index: number, dir?: number): Promise<void>;
  openQuickView(product: Product): void;
  /** Whether the product can be bought right now, and when that changes by itself. */
  saleOf(product: Product): Sale;
  /** The most units of a size the bag may hold, given what else is in it. */
  bagLimit(product: Product, size: string): LineLimit;
  /** Bag lines that cannot be ordered as they are, by line key. */
  bagIssues(): Map<string, LineIssue>;
  /** Calls `listener` every second (for drop countdowns) until the returned function is called. */
  onTick(listener: () => void): () => void;
  /**
   * Adds a unit to the bag, flying a thumbnail from `source` when given.
   * Returns false, after saying why in a toast, when stock or a drop's limit does not allow it.
   */
  addToBag(product: Product, size: string, source: Element | null): boolean;
  /** Shows a short notification through the app-wide toaster. */
  toast(message: string, tone?: ToastTone): void;
  /** Closes any panel and goes to the checkout page. */
  checkout(): void;
}
