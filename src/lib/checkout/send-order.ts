/**
 * @file send-order.ts
 * @description Sends an order from the browser to this site's `POST /api/orders`, which forwards
 * it to the AUREN API, and turns every outcome into a receipt or an `OrderError`.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { OrderError, type OrderFailureBody, type OrderReceipt, type OrderRequest } from "./order-request";

/** Longer than the server's own limit towards the API, so its clearer answer arrives first. */
const SEND_TIMEOUT_MS = 20_000;

/**
 * Places an order.
 * @param order - The order, with its idempotency key.
 * @returns The order's number and time.
 * @throws OrderError with the reason when it was refused or not confirmed.
 */
export async function sendOrder(order: OrderRequest): Promise<OrderReceipt> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(order),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    body = await response.json();
  } catch {
    // Offline, timed out or an unreadable answer: the order may still have been placed.
    throw new OrderError({ reason: "unconfirmed" });
  }
  if (response.ok) return body as OrderReceipt;
  const failure = (body as { error?: OrderFailureBody } | null)?.error;
  throw new OrderError(failure?.reason ? failure : { reason: "unconfirmed" });
}
