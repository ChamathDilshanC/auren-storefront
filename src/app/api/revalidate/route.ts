/**
 * @file route.ts
 * @description `POST /api/revalidate`: the AUREN API calls it after every admin change with
 * `Authorization: Bearer <REVALIDATE_SECRET>`. It expires the cached catalog at once, so the
 * next page load fetches the current catalog instead of being served the stale one. Without a
 * configured secret the endpoint does not exist (404), and the time-based refresh in
 * `getCatalog` still applies.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import { revalidateTag } from "next/cache";

import { CATALOG_TAG, isAuthorised, MIN_SECRET_LENGTH } from "@/lib/catalog/revalidate";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Expires the cached catalog.
 * @param request - The incoming request; only its `Authorization` header is read.
 * @returns 200 `{ revalidated: true }`, 401 for a wrong secret, or 404 when refresh is off.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    return Response.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  }
  if (!isAuthorised(request.headers.get("authorization"), secret)) {
    return Response.json({ error: "Unauthorised" }, { status: 401, headers: NO_STORE });
  }
  // `expire: 0` serves no stale copy: the next request waits for the fresh catalog.
  revalidateTag(CATALOG_TAG, { expire: 0 });
  return Response.json({ revalidated: true }, { headers: NO_STORE });
}
