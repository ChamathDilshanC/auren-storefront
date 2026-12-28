/**
 * @file revalidate.ts
 * @description Shared pieces of on-demand catalog refresh: the cache tag the catalog is stored
 * under, and the check of the bearer secret the AUREN API sends to `POST /api/revalidate`
 * after every admin change.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

/** Cache tag of the catalog; expiring it makes the next visit fetch a fresh catalog. */
export const CATALOG_TAG = "catalog";

/** Shortest secret accepted, matching the API's rule, so a guessable value never enables it. */
export const MIN_SECRET_LENGTH = 32;

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Checks an `Authorization` header against the configured secret in constant time.
 * @param header - The request's `Authorization` header, for example "Bearer abc…".
 * @param secret - `REVALIDATE_SECRET`; refresh is off when it is unset or too short.
 * @returns True only for "Bearer <secret>" with a usable secret.
 */
export function isAuthorised(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH || !header?.startsWith("Bearer ")) return false;
  // Comparing fixed-length digests keeps the comparison constant-time whatever the input length.
  return timingSafeEqual(digest(header.slice("Bearer ".length)), digest(secret));
}
