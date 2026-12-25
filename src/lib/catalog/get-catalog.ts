/**
 * @file get-catalog.ts
 * @description Server-side catalog loader: reads `GET /v1/catalog` from the AUREN API with a
 * bounded timeout and a short cache life, falling back to the bundled seed catalog so the
 * storefront always renders.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/catalog
 */

import "server-only";

import { cacheLife } from "next/cache";

import { normalizeCatalog } from "./normalize";
import seed from "./seed-catalog.json";
import type { Catalog } from "./types";

/** Upper bound for the catalog request; a slow API must not stall rendering. */
const CATALOG_TIMEOUT_MS = 5000;

/**
 * Returns the bundled seed catalog (the same data the database is seeded with).
 * @returns The normalised seed.
 * @throws Error if the bundled seed is invalid, which is a build-time defect.
 */
export function getSeedCatalog(): Catalog {
  const catalog = normalizeCatalog(seed);
  if (!catalog) throw new Error("The bundled seed catalog is invalid.");
  return catalog;
}

/**
 * Loads the published catalog. The server regenerates it in the background every 30 s, so admin
 * edits appear within about half a minute without hammering the API. `stale` (the client-side
 * window) stays at 5 minutes: anything shorter keeps the catalog out of the route's App Shell.
 * @returns The live catalog, or the seed when `API_URL` is unset or the API is unavailable.
 */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 30, expire: 3600 });

  const apiUrl = process.env.API_URL;
  if (!apiUrl) return getSeedCatalog();

  try {
    const response = await fetch(new URL("/v1/catalog", apiUrl), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`catalog request failed with HTTP ${response.status}`);
    const catalog = normalizeCatalog(await response.json());
    if (!catalog) throw new Error("catalog response did not match the expected shape");
    return catalog;
  } catch (error) {
    // Degrade to the seed instead of failing the page; the reason is logged server-side only.
    console.error("[catalog] falling back to the bundled seed:", error instanceof Error ? error.message : error);
    return getSeedCatalog();
  }
}
