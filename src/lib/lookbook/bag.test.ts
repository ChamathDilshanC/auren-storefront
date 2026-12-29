/**
 * @file bag.test.ts
 * @description Tests bag line operations, totals with the shipping rule and stored-bag parsing.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { MAX_LINE_QTY } from "@/lib/catalog/availability";

import { addLine, computeTotals, countUnits, parseStoredBag, removeLine, setLineQty } from "./bag";

const products = new Map([
  ["trench", { price_usd: 1240 }],
  ["runner", { price_usd: 290 }],
]);
const settings = { free_shipping_threshold_usd: 500, shipping_fee_usd: 25 };

describe("line operations", () => {
  it("merges the same product and size and keeps the input untouched", () => {
    const empty: never[] = [];
    const once = addLine(empty, "trench", "M");
    const twice = addLine(once, "trench", "M");
    expect(empty).toEqual([]);
    expect(once).toEqual([{ productId: "trench", size: "M", qty: 1 }]);
    expect(twice).toEqual([{ productId: "trench", size: "M", qty: 2 }]);
    expect(addLine(twice, "trench", "L")).toHaveLength(2);
  });

  it("clamps quantities and removes lines set to zero", () => {
    const lines = addLine([], "trench", "M", 500);
    expect(lines[0].qty).toBe(MAX_LINE_QTY);
    expect(setLineQty(lines, "trench", "M", 3)[0].qty).toBe(3);
    expect(setLineQty(lines, "trench", "M", 0)).toEqual([]);
    expect(removeLine(lines, "trench", "M")).toEqual([]);
  });

  it("counts units across lines", () => {
    const lines = addLine(addLine([], "trench", "M", 2), "runner", "S");
    expect(countUnits(lines)).toBe(3);
  });
});

describe("computeTotals", () => {
  it("ships an empty bag for free", () => {
    expect(computeTotals([], products, settings)).toEqual({ subtotal: 0, shipping: 0, total: 0, isFreeShipping: false });
  });

  it("charges the flat fee under the threshold", () => {
    const totals = computeTotals([{ productId: "runner", size: "M", qty: 1 }], products, settings);
    expect(totals).toEqual({ subtotal: 290, shipping: 25, total: 315, isFreeShipping: false });
  });

  it("ships free at or over the threshold and ignores unknown products", () => {
    const totals = computeTotals(
      [
        { productId: "trench", size: "M", qty: 1 },
        { productId: "gone", size: "M", qty: 4 },
      ],
      products,
      settings,
    );
    expect(totals).toEqual({ subtotal: 1240, shipping: 0, total: 1240, isFreeShipping: true });
    const exactly = computeTotals([{ productId: "runner", size: "M", qty: 1 }], products, {
      ...settings,
      free_shipping_threshold_usd: 290,
    });
    expect(exactly.isFreeShipping).toBe(true);
  });
});

describe("parseStoredBag", () => {
  const known = new Map([
    ["trench", { sizes: ["S", "M", "L"] }],
    ["runner", { sizes: ["S", "M", "L"] }],
    ["boot", { sizes: ["41", "42"] }],
  ]);

  it("returns an empty bag for missing or malformed data", () => {
    expect(parseStoredBag(null, known)).toEqual([]);
    expect(parseStoredBag("{not json", known)).toEqual([]);
    expect(parseStoredBag('{"productId":"trench"}', known)).toEqual([]);
  });

  it("drops sizes a product no longer comes in, such as a boot saved in M", () => {
    const raw = JSON.stringify([
      { productId: "boot", size: "M", qty: 1 },
      { productId: "boot", size: "42", qty: 1 },
    ]);
    expect(parseStoredBag(raw, known)).toEqual([{ productId: "boot", size: "42", qty: 1 }]);
  });

  it("keeps valid lines, drops unknown products and bad quantities, clamps the rest", () => {
    const raw = JSON.stringify([
      { productId: "trench", size: "M", qty: 2 },
      { productId: "deleted", size: "M", qty: 1 },
      { productId: "runner", size: "S", qty: 0 },
      { productId: "runner", size: "L", qty: 1000.7 },
      { productId: "runner", size: 5, qty: 1 },
      "junk",
    ]);
    expect(parseStoredBag(raw, known)).toEqual([
      { productId: "trench", size: "M", qty: 2 },
      { productId: "runner", size: "L", qty: MAX_LINE_QTY },
    ]);
  });
});
