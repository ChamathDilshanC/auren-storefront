/**
 * @file money.test.ts
 * @description Tests currency conversion, formatting, easing and currency resolution.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import type { Currency } from "@/lib/catalog/types";

import { convertUsd, easeOutQuart, formatMoney, formatUsdIn, resolveCurrency } from "./money";

const currency = (code: string, symbol: string, rate: number, decimals: number, sort_order: number): Currency => ({
  code,
  symbol,
  rate,
  decimals,
  sort_order,
  is_active: true,
});
const USD = currency("USD", "$", 1, 2, 1);
const EUR = currency("EUR", "€", 0.92, 2, 2);
const JPY = currency("JPY", "¥", 151, 0, 4);
const LKR = currency("LKR", "Rs", 333, 2, 0);

describe("formatting", () => {
  it("formats USD with grouping and two decimals", () => {
    expect(formatMoney(1240, USD)).toBe("$1,240.00");
    expect(formatUsdIn(1800, USD)).toBe("$1,800.00");
  });

  it("converts and formats other currencies with their decimals", () => {
    expect(convertUsd(1000, EUR)).toBeCloseTo(920, 6);
    expect(formatUsdIn(1240, EUR)).toBe("€1,140.80");
    expect(formatUsdIn(1240, JPY)).toBe("¥187,240");
  });

  it("separates letter symbols from the digits with a non-breaking space", () => {
    expect(formatUsdIn(1240, LKR)).toBe("Rs\u00a0412,920.00");
    expect(formatMoney(5, currency("SEK", "kr", 1, 0, 9))).toBe("kr\u00a05");
  });
});

describe("easeOutQuart", () => {
  it("runs from 0 to 1, front-loaded, and clamps", () => {
    expect(easeOutQuart(0)).toBe(0);
    expect(easeOutQuart(1)).toBe(1);
    expect(easeOutQuart(0.5)).toBeCloseTo(0.9375, 6);
    expect(easeOutQuart(-1)).toBe(0);
    expect(easeOutQuart(2)).toBe(1);
  });
});

describe("resolveCurrency", () => {
  it("returns the stored preference when it is active", () => {
    expect(resolveCurrency([USD, EUR, JPY], "JPY")).toBe(JPY);
  });

  it("falls back to USD for unknown or missing preferences", () => {
    expect(resolveCurrency([USD, EUR], "XYZ")).toBe(USD);
    expect(resolveCurrency([EUR, USD], null)).toBe(USD);
  });

  it("uses the store default when there is no usable preference", () => {
    expect(resolveCurrency([LKR, USD, EUR], null, "LKR")).toBe(LKR);
    expect(resolveCurrency([LKR, USD, EUR], "XYZ", "LKR")).toBe(LKR);
    expect(resolveCurrency([LKR, USD, EUR], "EUR", "LKR")).toBe(EUR);
    expect(resolveCurrency([USD, EUR], null, "LKR")).toBe(USD);
  });

  it("falls back to a base USD currency when the list is empty", () => {
    expect(resolveCurrency([], null)).toMatchObject({ code: "USD", rate: 1 });
  });
});
