/**
 * @file search.ts
 * @description Pure archive search: builds a searchable index of every piece and filters it
 * with all-token matching; also produces the overlay's counter copy.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import type { Look, Product } from "@/lib/catalog/types";

/** One searchable piece. */
export interface SearchEntry {
  product: Product;
  look: Look;
  lookIndex: number;
  haystack: string;
}

/**
 * Indexes every product of every look by code, title, collaboration, season and colour.
 * @param looks - Looks in display order.
 * @returns Entries in display order.
 */
export function buildSearchIndex(looks: Look[]): SearchEntry[] {
  return looks.flatMap((look, lookIndex) =>
    look.products.map((product) => ({
      product,
      look,
      lookIndex,
      haystack: [
        product.code,
        product.title,
        look.collab_primary,
        look.collab_partner,
        look.season,
        product.colour_name,
      ]
        .join(" ")
        .toLowerCase(),
    })),
  );
}

/**
 * Filters entries so that every whitespace-separated query token appears in the entry.
 * @param entries - The index.
 * @param query - Raw user input.
 * @returns Matching entries (all entries for an empty query).
 * @example
 * filterEntries(index, "boot").length; // 3 with the seed catalog
 */
export function filterEntries(entries: SearchEntry[], query: string): SearchEntry[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return entries;
  return entries.filter((entry) => tokens.every((token) => entry.haystack.includes(token)));
}

/**
 * Builds the counter line above the results.
 * @param count - Number of matching pieces.
 * @param lookCount - Number of looks in the archive.
 * @param query - Raw user input.
 * @returns e.g. `12 PIECES ACROSS 5 LOOKS` or `3 PIECES MATCHING "BOOT"`.
 */
export function searchCounterText(count: number, lookCount: number, query: string): string {
  const noun = count === 1 ? "PIECE" : "PIECES";
  const trimmed = query.trim();
  if (!trimmed) return `${count} ${noun} ACROSS ${lookCount} ${lookCount === 1 ? "LOOK" : "LOOKS"}`;
  return `${count} ${noun} MATCHING "${trimmed.toUpperCase()}"`;
}
