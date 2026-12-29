/**
 * @file format.ts
 * @description Pure copy helpers for the lookbook: names, counters, labels and look totals.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-29
 * @module storefront/lookbook
 */

import type { Look, Product } from "@/lib/catalog/types";

/**
 * Zero-pads a number to two digits.
 * @param value - A non-negative integer.
 * @returns e.g. `"05"`.
 */
export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * The display name used on tags, toasts and the bag: code plus title.
 * @param product - The product.
 * @returns e.g. `"AK 07 Tech Trench"`.
 */
export function productName(product: Pick<Product, "code" | "title">): string {
  return `${product.code} ${product.title}`;
}

/**
 * The collaboration as written in running text.
 * @param look - The look.
 * @returns e.g. `"Asker × KODA"`.
 */
export function collabName(look: Pick<Look, "collab_primary" | "collab_partner">): string {
  return `${look.collab_primary} × ${look.collab_partner}`;
}

/**
 * The collaboration in capitals, as used by the background wordmark.
 * @param look - The look.
 * @returns e.g. `"ASKER × KODA"`.
 */
export function collabCaps(look: Pick<Look, "collab_primary" | "collab_partner">): string {
  return collabName(look).toUpperCase();
}

/**
 * Unique seasons in order of first appearance, for the index header.
 * @param looks - Looks in display order.
 * @returns e.g. `"AW26 / SS27"`.
 */
export function seasonsLabel(looks: Pick<Look, "season">[]): string {
  return [...new Set(looks.map((look) => look.season))].join(" / ");
}

/**
 * Sum of the look's product prices in USD (the "Total" line).
 * @param look - The look with its products.
 * @returns The total in USD.
 */
export function lookTotalUsd(look: Pick<Look, "products">): number {
  return look.products.reduce((sum, product) => sum + product.price_usd, 0);
}

/**
 * Label for the quick-view close-up, rounding the crop zoom up to whole hundreds.
 * @param zoom - The product's crop zoom.
 * @returns e.g. `"DETAIL · 300%"` for a zoom of 2.6.
 */
export function detailZoomLabel(zoom: number): string {
  return `DETAIL · ${Math.ceil(zoom) * 100}%`;
}

/**
 * Splits size chips into even rows, so six shoe sizes become 3 + 3 rather than 4 + 2.
 * @param count - Number of chips.
 * @param perRow - Most chips that fit in a row.
 * @returns Columns to lay them out in.
 */
export function chipColumns(count: number, perRow: number): number {
  return Math.max(1, Math.ceil(count / Math.ceil(count / perRow)));
}

/**
 * The first sentence of a longer note, for places with room for one line of it.
 * @param text - Running text.
 * @returns Everything up to the first full stop that a new sentence follows, or all of it.
 */
export function firstSentence(text: string): string {
  return /^[\s\S]*?[.!?](?=\s+[A-Z])/.exec(text.trim())?.[0] ?? text.trim();
}

/**
 * The "This look N positions" line.
 * @param count - Number of products in the look.
 * @returns e.g. `"This look 2 positions"` or `"This look 1 position"`.
 */
export function positionsLabel(count: number): string {
  return `This look ${count} ${count === 1 ? "position" : "positions"}`;
}
