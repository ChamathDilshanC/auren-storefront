/**
 * @file bag.ts
 * @description Pure shopping-bag state: immutable line operations, totals, the shipping rule
 * and safe parsing of the persisted bag.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import type { Product, StoreSettings } from "@/lib/catalog/types";

/** Largest quantity a single bag line may hold. */
export const MAX_LINE_QTY = 99;

/** One product/size combination in the bag. */
export interface BagLine {
  productId: string;
  size: string;
  qty: number;
}

/** Monetary summary of the bag, in USD. */
export interface BagTotals {
  subtotal: number;
  shipping: number;
  total: number;
  isFreeShipping: boolean;
}

const sameLine = (line: BagLine, productId: string, size: string) =>
  line.productId === productId && line.size === size;

/**
 * Adds units of a product in a size, merging with an existing line.
 * @param lines - Current lines.
 * @param productId - Product to add.
 * @param size - Chosen size label.
 * @param qty - Units to add (default 1).
 * @returns New lines; the input is not mutated.
 */
export function addLine(lines: readonly BagLine[], productId: string, size: string, qty = 1): BagLine[] {
  const existing = lines.find((line) => sameLine(line, productId, size));
  if (!existing) return [...lines, { productId, size, qty: Math.min(qty, MAX_LINE_QTY) }];
  return lines.map((line) =>
    line === existing ? { ...line, qty: Math.min(line.qty + qty, MAX_LINE_QTY) } : line,
  );
}

/**
 * Sets a line's quantity; zero or less removes the line.
 * @param lines - Current lines.
 * @param productId - Product of the line.
 * @param size - Size of the line.
 * @param qty - New quantity.
 * @returns New lines.
 */
export function setLineQty(lines: readonly BagLine[], productId: string, size: string, qty: number): BagLine[] {
  if (qty <= 0) return removeLine(lines, productId, size);
  return lines.map((line) =>
    sameLine(line, productId, size) ? { ...line, qty: Math.min(qty, MAX_LINE_QTY) } : line,
  );
}

/**
 * Removes a line.
 * @param lines - Current lines.
 * @param productId - Product of the line.
 * @param size - Size of the line.
 * @returns New lines without that combination.
 */
export function removeLine(lines: readonly BagLine[], productId: string, size: string): BagLine[] {
  return lines.filter((line) => !sameLine(line, productId, size));
}

/**
 * Counts units across all lines (the "Bag (n)" number).
 * @param lines - Current lines.
 * @returns Total units.
 */
export function countUnits(lines: readonly BagLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

/**
 * Computes subtotal, shipping and total in USD. Shipping is free when the subtotal reaches
 * the admin threshold, otherwise the flat fee; an empty bag ships nothing.
 * @param lines - Current lines.
 * @param products - Products by id (unknown ids are ignored).
 * @param settings - Threshold and fee.
 * @returns The bag totals.
 */
export function computeTotals(
  lines: readonly BagLine[],
  products: ReadonlyMap<string, Pick<Product, "price_usd">>,
  settings: Pick<StoreSettings, "free_shipping_threshold_usd" | "shipping_fee_usd">,
): BagTotals {
  const subtotal = lines.reduce((sum, line) => sum + (products.get(line.productId)?.price_usd ?? 0) * line.qty, 0);
  const isFreeShipping = subtotal >= settings.free_shipping_threshold_usd;
  const shipping = subtotal === 0 || isFreeShipping ? 0 : settings.shipping_fee_usd;
  return { subtotal, shipping, total: subtotal + shipping, isFreeShipping: subtotal > 0 && isFreeShipping };
}

/**
 * Parses a persisted bag, discarding anything malformed or referring to unknown products.
 * @param raw - The stored JSON string (or null).
 * @param knownIds - Ids of products that still exist.
 * @returns Valid lines (quantities clamped to 1–99).
 */
export function parseStoredBag(raw: string | null, knownIds: ReadonlySet<string>): BagLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const lines: BagLine[] = [];
  for (const item of data) {
    if (typeof item !== "object" || item === null) continue;
    const { productId, size, qty } = item as Record<string, unknown>;
    if (typeof productId !== "string" || typeof size !== "string" || typeof qty !== "number") continue;
    if (!knownIds.has(productId) || !Number.isFinite(qty) || qty < 1) continue;
    lines.push({ productId, size, qty: Math.min(Math.floor(qty), MAX_LINE_QTY) });
  }
  return lines;
}

/**
 * Chooses the size the "+" (add whole look) button uses: M when offered, otherwise the first.
 * @param sizes - Sizes the product is offered in.
 * @param preferred - Preferred size label.
 * @returns The size to add.
 */
export function pickDefaultSize(sizes: string[], preferred: string): string {
  return sizes.includes(preferred) ? preferred : (sizes[0] ?? preferred);
}
