/**
 * @file route.ts
 * @description `POST /api/orders`: takes an order from the checkout, forwards its known fields to
 * the AUREN API (`POST /v1/orders`) and answers with the order number or a machine-readable
 * reason. After a sale, or a refusal that shows the cached catalog is out of date, it expires
 * the catalog so the next page load shows the real stock. Nothing about the shopper is logged.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { revalidateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog/revalidate";
import {
  isStaleCatalog,
  type OrderFailureBody,
  type OrderReceipt,
  pickOrderFields,
  readRefusal,
} from "@/lib/checkout/order-request";

/** Upper bound for the API call; placing an order writes several rows, so more than a read. */
const ORDER_TIMEOUT_MS = 12_000;
/** A full order (50 lines and an address) stays well under this. */
const MAX_BODY_BYTES = 20_000;

const NO_STORE = { "Cache-Control": "no-store" };

function fail(status: number, error: OrderFailureBody): Response {
  if (isStaleCatalog(error.reason)) revalidateTag(CATALOG_TAG, { expire: 0 });
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** Reads and trims the body to the known order fields; null when it is not an order. */
async function readOrder(request: Request): Promise<Record<string, unknown> | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    return pickOrderFields(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Places an order.
 * @param request - JSON body as in `OrderRequest`.
 * @returns 201 with the number and time; 400 or 422 `invalid`; 409 with the API's reason; 503
 *   `unavailable` without an API; 502 `unconfirmed` when the API gave no clear answer.
 */
export async function POST(request: Request): Promise<Response> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return fail(503, { reason: "unavailable" });
  const order = await readOrder(request);
  if (!order) return Response.json({ error: { reason: "invalid" } }, { status: 400, headers: NO_STORE });

  let response: Response;
  let body: unknown;
  try {
    response = await fetch(new URL("/v1/orders", apiUrl), {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(ORDER_TIMEOUT_MS),
    });
    body = await response.json();
  } catch (error) {
    console.error("[orders] no answer from the API:", error instanceof Error ? error.name : "unknown error");
    return fail(502, { reason: "unconfirmed" });
  }

  if (response.status === 409) return fail(409, readRefusal(body));
  if (response.status === 422) return fail(422, { reason: "invalid" });
  if (!response.ok) {
    console.error(`[orders] the API answered HTTP ${response.status}`);
    return fail(502, { reason: "unconfirmed" });
  }
  revalidateTag(CATALOG_TAG, { expire: 0 });
  const { number, created_at } = body as OrderReceipt;
  return Response.json({ number, created_at } satisfies OrderReceipt, { status: 201, headers: NO_STORE });
}
