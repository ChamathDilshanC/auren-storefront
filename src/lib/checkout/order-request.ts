/**
 * @file order-request.ts
 * @description The order a checkout sends to `POST /api/orders`: building it from the form and
 * bag, the allowlist of fields the server forwards to the AUREN API (card details are not among
 * them), the idempotency key, and the wording of every refusal.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import type { Product } from "@/lib/catalog/types";
import { productName } from "@/lib/lookbook/format";

import type { Fulfilment, OrderLine } from "./order";
import type { PaymentId } from "./payment-methods";
import { type CheckoutForm, normalizePhone } from "./validation";

/** Body of `POST /v1/orders`, as the AUREN API defines it. Amounts are USD. */
export interface OrderRequest {
  idempotency_key: string;
  fulfilment: Fulfilment;
  payment_method: PaymentId;
  customer_name: string;
  email: string;
  phone: string;
  address: { line1: string; line2: string; city: string; postal_code: string; country: string } | null;
  currency: string;
  /** The total the shopper saw; the API refuses the order when its own total differs. */
  expected_total_usd: number;
  lines: { product_id: string; size: string; quantity: number }[];
}

/** What the store returns for a saved order. */
export interface OrderReceipt {
  number: string;
  /** ISO timestamp. */
  created_at: string;
}

/**
 * Builds the order from what the shopper typed. The card is left out on purpose: it is only
 * checked in the browser (test mode) and never sent.
 * @param form - The validated form.
 * @param lines - Order lines from the bag.
 * @param totalUsd - The total shown to the shopper.
 * @param currency - Code of the currency the shopper sees.
 * @returns The request without its idempotency key.
 */
export function buildOrderRequest(
  form: Omit<CheckoutForm, "card">,
  lines: readonly OrderLine[],
  totalUsd: number,
  currency: string,
): Omit<OrderRequest, "idempotency_key"> {
  const { address, contact } = form;
  return {
    fulfilment: form.fulfilment,
    payment_method: form.payment,
    customer_name: contact.fullName.trim(),
    email: contact.email.trim(),
    phone: normalizePhone(contact.phone),
    address:
      form.fulfilment === "delivery"
        ? {
            line1: address.line1.trim(),
            line2: address.line2.trim(),
            city: address.city.trim(),
            postal_code: address.postalCode.trim(),
            country: address.country,
          }
        : null,
    currency,
    // Prices have two decimals; summing them as floats may not.
    expected_total_usd: Math.round(totalUsd * 100) / 100,
    lines: lines.map((line) => ({ product_id: line.product.id, size: line.size, quantity: line.qty })),
  };
}

/** An idempotency key and the order it was made for. */
export interface OrderKey {
  key: string;
  order: string;
}

/**
 * Keeps the key while the same order is retried, so an answer lost on the way cannot turn into
 * two orders, and makes a new one as soon as anything in the order changes.
 * @param previous - The key of the last attempt, if any.
 * @param order - The order about to be sent.
 * @param createKey - Makes a UUID.
 * @returns The key to send and remember.
 */
export function orderKeyFor(previous: OrderKey | null, order: object, createKey: () => string): OrderKey {
  const content = JSON.stringify(order);
  return previous?.order === content ? previous : { key: createKey(), order: content };
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const pick = (source: Json, keys: readonly string[]): Json =>
  Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));

const ORDER_FIELDS = [
  "idempotency_key",
  "fulfilment",
  "payment_method",
  "customer_name",
  "email",
  "phone",
  "currency",
  "expected_total_usd",
] as const;
const ADDRESS_FIELDS = ["line1", "line2", "city", "postal_code", "country"] as const;
const LINE_FIELDS = ["product_id", "size", "quantity"] as const;

/**
 * Copies only the known order fields, so nothing else a browser sends (card details above all)
 * can reach the API. The API validates the values.
 * @param raw - Parsed request body.
 * @returns The fields to forward, or null when the body is not an order at all.
 */
export function pickOrderFields(raw: unknown): Json | null {
  if (!isObject(raw) || !Array.isArray(raw.lines) || !raw.lines.every(isObject)) return null;
  return {
    ...pick(raw, ORDER_FIELDS),
    address: isObject(raw.address) ? pick(raw.address, ADDRESS_FIELDS) : null,
    lines: raw.lines.map((line) => pick(line, LINE_FIELDS)),
  };
}

/**
 * Why an order was not placed: the API's `reason` for a refusal, or `invalid` (rejected
 * details), `unavailable` (this store cannot take orders) and `unconfirmed` (no clear answer,
 * so the order may or may not exist).
 */
export type OrderFailure =
  | "insufficient_stock"
  | "product_unavailable"
  | "price_changed"
  | "drop_not_started"
  | "drop_ended"
  | "drop_limit"
  | "invalid"
  | "unavailable"
  | "unconfirmed";

const API_REASONS: readonly string[] = [
  "insufficient_stock",
  "product_unavailable",
  "price_changed",
  "drop_not_started",
  "drop_ended",
  "drop_limit",
] satisfies OrderFailure[];

/** The error body of `POST /api/orders`. */
export interface OrderFailureBody {
  reason: OrderFailure;
  product_id?: string;
  size?: string;
  available?: number;
  max_per_order?: number;
}

/**
 * Reads the API's conflict body, keeping only the details the checkout words.
 * @param raw - Parsed body of a 409.
 * @returns The failure; an unknown reason counts as `product_unavailable`, which asks the
 *   shopper to look at the bag again.
 */
export function readRefusal(raw: unknown): OrderFailureBody {
  const details = isObject(raw) && isObject(raw.error) && isObject(raw.error.details) ? raw.error.details : {};
  const { reason, product_id, size, available, max_per_order } = details;
  return {
    reason:
      typeof reason === "string" && API_REASONS.includes(reason) ? (reason as OrderFailure) : "product_unavailable",
    ...(typeof product_id === "string" && { product_id }),
    ...(typeof size === "string" && { size }),
    ...(typeof available === "number" && { available }),
    ...(typeof max_per_order === "number" && { max_per_order }),
  };
}

/** An order that was not placed. Its `message` is the reason code; word it with {@link describeFailure}. */
export class OrderError extends Error {
  /**
   * @param failure - The failure body.
   */
  constructor(readonly failure: OrderFailureBody) {
    super(failure.reason);
    this.name = "OrderError";
  }
}

/**
 * Reads why an attempt failed.
 * @param error - Whatever was thrown.
 * @returns The failure; anything but an `OrderError` leaves the order unconfirmed.
 */
export function failureOf(error: unknown): OrderFailureBody {
  return error instanceof OrderError ? error.failure : { reason: "unconfirmed" };
}

/** Failures caused by a catalog that moved on while the shopper was checking out. */
export function isStaleCatalog(reason: OrderFailure): boolean {
  return API_REASONS.includes(reason) || reason === "invalid";
}

/**
 * Words a failure for the shopper: what happened and what to do next.
 * @param failure - The failure body.
 * @param products - Products by id, to name the one concerned.
 * @returns One or two short sentences.
 */
export function describeFailure(
  failure: OrderFailureBody,
  products: ReadonlyMap<string, Pick<Product, "code" | "title">>,
): string {
  const product = failure.product_id ? products.get(failure.product_id) : undefined;
  const name = product ? productName(product) : "One of your items";
  const inSize = failure.size ? ` in ${failure.size}` : "";
  switch (failure.reason) {
    case "insufficient_stock":
      return failure.available
        ? `Only ${failure.available} left of ${name}${inSize}. Update your bag and try again.`
        : `${name}${inSize} just sold out. Remove it to continue.`;
    case "product_unavailable":
      return `${name} is no longer available. Remove it to continue.`;
    case "price_changed":
      return "A price changed while you were checking out. Check the new total and try again.";
    case "drop_not_started":
      return `${name} has not been released yet.`;
    case "drop_ended":
      return `The drop for ${name} has ended. Remove it to continue.`;
    case "drop_limit":
      return `${name} is limited to ${failure.max_per_order ?? "fewer"} per order.`;
    case "invalid":
      return "The store did not accept some of the details. Check the form and try again.";
    case "unavailable":
      return "The store cannot take orders right now. Nothing was ordered.";
    case "unconfirmed":
      return "We could not confirm your order. Try again: the same order is never placed twice.";
  }
}
