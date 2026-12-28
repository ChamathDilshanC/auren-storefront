/**
 * @file order-request.test.ts
 * @description Tests the order sent to the store: built without card data, forwarded through an
 * allowlist, keyed so a retry is not a second order, and refusals worded for the shopper.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import { normalizeCatalog } from "@/lib/catalog/normalize";
import seed from "@/lib/catalog/seed-catalog.json";

import { buildOrderLines, indexProducts } from "./order";
import {
  buildOrderRequest,
  describeFailure,
  isStaleCatalog,
  type OrderFailure,
  orderKeyFor,
  pickOrderFields,
  readRefusal,
} from "./order-request";
import type { CheckoutForm } from "./validation";

const products = indexProducts(normalizeCatalog(seed)!.looks);
const [[bootId]] = [...products].filter(([, entry]) => entry.product.title === "Strap Boot");
const names = new Map([...products].map(([id, entry]) => [id, entry.product]));
const form: CheckoutForm = {
  fulfilment: "delivery",
  payment: "card",
  contact: { fullName: " Test Shopper ", email: "shopper@example.com ", phone: "+94 (77) 123-4567" },
  address: { line1: "1 Test Road ", line2: "", city: "Colombo", postalCode: "00100", country: "Sri Lanka" },
  card: { name: "Test Shopper", number: "4242 4242 4242 4242", expiry: "12 / 30", cvc: "123" },
};
const lines = buildOrderLines([{ productId: bootId, size: "42", qty: 2 }], products);

describe("buildOrderRequest", () => {
  it("sends trimmed details, a bare phone number and no card data", () => {
    const request = buildOrderRequest(form, lines, 1120.1 + 0.2, "LKR");
    expect(request).toEqual({
      fulfilment: "delivery",
      payment_method: "card",
      customer_name: "Test Shopper",
      email: "shopper@example.com",
      phone: "+94771234567",
      address: { line1: "1 Test Road", line2: "", city: "Colombo", postal_code: "00100", country: "Sri Lanka" },
      currency: "LKR",
      expected_total_usd: 1120.3,
      lines: [{ product_id: bootId, size: "42", quantity: 2 }],
    });
    expect(JSON.stringify(request)).not.toContain("4242 4242");
  });

  it("has no address for a pickup", () => {
    expect(buildOrderRequest({ ...form, fulfilment: "pickup" }, lines, 1120, "USD").address).toBeNull();
  });
});

describe("orderKeyFor", () => {
  it("keeps the key for a retry and changes it with the order", () => {
    let made = 0;
    const createKey = () => `key-${(made += 1)}`;
    const first = orderKeyFor(null, { total: 1 }, createKey);
    expect(orderKeyFor(first, { total: 1 }, createKey)).toBe(first);
    expect(orderKeyFor(first, { total: 2 }, createKey).key).toBe("key-2");
  });
});

describe("pickOrderFields", () => {
  it("drops everything that is not part of an order", () => {
    const picked = pickOrderFields({
      ...buildOrderRequest(form, lines, 1120, "USD"),
      idempotency_key: "key",
      card: form.card,
      address: { line1: "1 Test Road", cvc: "123" },
      lines: [{ product_id: bootId, size: "42", quantity: 1, unit_price_usd: 0.01 }],
    });
    expect(picked).not.toHaveProperty("card");
    expect(picked?.address).toEqual({ line1: "1 Test Road" });
    expect(picked?.lines).toEqual([{ product_id: bootId, size: "42", quantity: 1 }]);
    expect(picked?.idempotency_key).toBe("key");
  });

  it("rejects bodies that are not an order", () => {
    for (const body of [null, [], "order", {}, { lines: "none" }, { lines: [1] }]) {
      expect(pickOrderFields(body)).toBeNull();
    }
  });
});

describe("refusals", () => {
  const conflict = (details: object) => ({ error: { code: "conflict", message: "…", details } });

  it("keeps the reason and the details the checkout words", () => {
    expect(
      readRefusal(conflict({ reason: "insufficient_stock", product_id: bootId, size: "42", available: 1, extra: true })),
    ).toEqual({ reason: "insufficient_stock", product_id: bootId, size: "42", available: 1 });
    expect(readRefusal(conflict({ reason: "something_new" }))).toEqual({ reason: "product_unavailable" });
    expect(readRefusal("oops")).toEqual({ reason: "product_unavailable" });
  });

  it("names the product and says what to do", () => {
    const words = (reason: OrderFailure, extra = {}) => describeFailure({ reason, product_id: bootId, ...extra }, names);
    expect(words("insufficient_stock", { size: "42", available: 1 })).toBe(
      "Only 1 left of AK 07 Strap Boot in 42. Update your bag and try again.",
    );
    expect(words("insufficient_stock", { size: "42", available: 0 })).toBe(
      "AK 07 Strap Boot in 42 just sold out. Remove it to continue.",
    );
    expect(words("drop_limit", { max_per_order: 1 })).toBe("AK 07 Strap Boot is limited to 1 per order.");
    expect(describeFailure({ reason: "drop_ended", product_id: "gone" }, names)).toContain("One of your items");
  });

  it("reloads the catalog only when it can be the cause", () => {
    expect(isStaleCatalog("price_changed")).toBe(true);
    expect(isStaleCatalog("unconfirmed")).toBe(false);
    expect(isStaleCatalog("unavailable")).toBe(false);
  });
});
