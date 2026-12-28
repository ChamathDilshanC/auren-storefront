/**
 * @file order.test.ts
 * @description Tests order lines and totals for delivery and pickup, the free-delivery rule, the
 * saving, and order numbers.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import { normalizeCatalog } from "@/lib/catalog/normalize";
import seed from "@/lib/catalog/seed-catalog.json";

import { buildOrderLines, computeOrderTotals, createOrderNumber, indexProducts } from "./order";

const catalog = normalizeCatalog(seed)!;
const products = indexProducts(catalog.looks);
const [trench, boot] = catalog.looks[0].products; // 1240 and 560 USD
const RULES = { free_shipping_threshold_usd: 500, shipping_fee_usd: 25 };

describe("buildOrderLines", () => {
  it("prices lines from the catalog and drops unknown products", () => {
    const lines = buildOrderLines(
      [
        { productId: trench.id, size: "M", qty: 2 },
        { productId: "gone", size: "M", qty: 1 },
      ],
      products,
    );
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ size: "M", qty: 2, lineUsd: 2480 });
    expect(lines[0].look.slug).toBe("asker-koda");
  });
});

describe("computeOrderTotals", () => {
  const cheap = { ...boot, id: "cheap", price_usd: 100 };
  const cheapLines = buildOrderLines([{ productId: "cheap", size: "M", qty: 1 }], new Map([
    ["cheap", { product: cheap, look: catalog.looks[0] }],
  ]));

  it("charges the delivery fee below the threshold and says how much is left", () => {
    expect(computeOrderTotals(cheapLines, RULES, "delivery")).toEqual({
      units: 1,
      subtotalUsd: 100,
      deliveryUsd: 25,
      savingsUsd: 0,
      totalUsd: 125,
      toFreeDeliveryUsd: 400,
    });
  });

  it("delivers free from the threshold and counts the fee as a saving", () => {
    const lines = buildOrderLines([{ productId: boot.id, size: "42", qty: 1 }], products);
    expect(computeOrderTotals(lines, RULES, "delivery")).toMatchObject({
      deliveryUsd: 0,
      savingsUsd: 25,
      totalUsd: boot.price_usd,
      toFreeDeliveryUsd: 0,
    });
  });

  it("makes pickup free", () => {
    expect(computeOrderTotals(cheapLines, RULES, "pickup")).toMatchObject({
      deliveryUsd: 0,
      savingsUsd: 25,
      totalUsd: 100,
      toFreeDeliveryUsd: 0,
    });
  });

  it("is all zero for an empty order", () => {
    expect(computeOrderTotals([], RULES, "delivery")).toEqual({
      units: 0,
      subtotalUsd: 0,
      deliveryUsd: 0,
      savingsUsd: 0,
      totalUsd: 0,
      toFreeDeliveryUsd: 0,
    });
  });
});

describe("createOrderNumber", () => {
  it("builds AUR-XXXX-XXXX from unambiguous characters", () => {
    expect(createOrderNumber(() => 0)).toBe("AUR-AAAA-AAAA");
    expect(createOrderNumber(() => 0.9999)).toBe("AUR-9999-9999");
    expect(createOrderNumber()).toMatch(/^AUR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
});
