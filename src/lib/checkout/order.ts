/**
 * @file order.ts
 * @description Pure order maths for the checkout: bag lines resolved against the catalog (prices
 * always come from the catalog, never from storage), delivery or pickup totals with the
 * free-delivery rule, the saving shown to the shopper, and demo order numbers.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import type { Currency, Look, Product, StoreSettings } from "@/lib/catalog/types";
import type { BagLine } from "@/lib/lookbook/bag";

/** How the order reaches the shopper. */
export type Fulfilment = "delivery" | "pickup";

/** A bag line with its product, look and USD line total. */
export interface OrderLine {
  product: Product;
  look: Look;
  size: string;
  qty: number;
  lineUsd: number;
}

/** Order totals in USD. */
export interface OrderTotals {
  units: number;
  subtotalUsd: number;
  deliveryUsd: number;
  /** Delivery fee the shopper does not pay (free delivery or pickup). */
  savingsUsd: number;
  totalUsd: number;
  /** Subtotal still needed for free delivery; 0 once reached. */
  toFreeDeliveryUsd: number;
}

/** Settings the totals depend on. */
export type ShippingRules = Pick<StoreSettings, "free_shipping_threshold_usd" | "shipping_fee_usd">;

/**
 * Indexes every published product with its look.
 * @param looks - Published looks.
 * @returns Product id → product and look.
 */
export function indexProducts(looks: readonly Look[]): Map<string, { product: Product; look: Look }> {
  const index = new Map<string, { product: Product; look: Look }>();
  for (const look of looks) for (const product of look.products) index.set(product.id, { product, look });
  return index;
}

/**
 * Resolves bag lines against the catalog, dropping lines whose product is gone.
 * @param lines - Stored bag lines.
 * @param products - Products by id (see {@link indexProducts}).
 * @returns Order lines in bag order.
 */
export function buildOrderLines(
  lines: readonly BagLine[],
  products: ReadonlyMap<string, { product: Product; look: Look }>,
): OrderLine[] {
  return lines.flatMap((line) => {
    const entry = products.get(line.productId);
    if (!entry) return [];
    return [{ ...entry, size: line.size, qty: line.qty, lineUsd: entry.product.price_usd * line.qty }];
  });
}

/**
 * Computes the order totals. Delivery is free from the threshold and costs the flat fee below
 * it; pickup is always free. The saving is the fee the shopper avoids either way.
 * @param lines - Order lines.
 * @param rules - Free-delivery threshold and fee (USD).
 * @param fulfilment - Delivery or pickup.
 * @returns Totals in USD; all zero for an empty order.
 */
export function computeOrderTotals(
  lines: readonly OrderLine[],
  rules: ShippingRules,
  fulfilment: Fulfilment,
): OrderTotals {
  const units = lines.reduce((sum, line) => sum + line.qty, 0);
  const subtotalUsd = lines.reduce((sum, line) => sum + line.lineUsd, 0);
  if (subtotalUsd === 0) {
    return { units, subtotalUsd, deliveryUsd: 0, savingsUsd: 0, totalUsd: 0, toFreeDeliveryUsd: 0 };
  }
  const freeDelivery = subtotalUsd >= rules.free_shipping_threshold_usd;
  const deliveryUsd = fulfilment === "delivery" && !freeDelivery ? rules.shipping_fee_usd : 0;
  return {
    units,
    subtotalUsd,
    deliveryUsd,
    savingsUsd: rules.shipping_fee_usd - deliveryUsd,
    totalUsd: subtotalUsd + deliveryUsd,
    toFreeDeliveryUsd:
      fulfilment === "delivery" ? Math.max(0, rules.free_shipping_threshold_usd - subtotalUsd) : 0,
  };
}

/** A confirmed demo order, frozen at confirmation so the receipt survives clearing the bag. */
export interface PlacedOrder {
  number: string;
  /** ISO timestamp. */
  placedAt: string;
  fulfilment: Fulfilment;
  /** How it was (or will be) paid, for example "Test Visa •••• 4242". */
  paymentLabel: string;
  currency: Currency;
  lines: OrderLine[];
  totals: OrderTotals;
  contactName: string;
  email: string;
  /** One-line delivery address, or null for pickup. */
  deliverTo: string | null;
}

/** Characters for order numbers: no 0/O or 1/I, so they read aloud cleanly. */
const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Creates a demo order number such as `AUR-7KQ2-9F3D`.
 * @param random - Source of randomness in [0, 1) (injectable for tests).
 * @returns The order number.
 */
export function createOrderNumber(random: () => number = Math.random): string {
  const pick = () => ORDER_ALPHABET[Math.floor(random() * ORDER_ALPHABET.length) % ORDER_ALPHABET.length];
  const block = () => Array.from({ length: 4 }, pick).join("");
  return `AUR-${block()}-${block()}`;
}
