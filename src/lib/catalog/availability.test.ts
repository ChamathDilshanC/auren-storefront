/**
 * @file availability.test.ts
 * @description Tests what can be bought: drop windows, stock and per-order limits, bag line
 * issues, the default size and the countdown copy.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import { describe, expect, it } from "vitest";

import {
  bagLimit,
  defaultSize,
  findLineIssues,
  formatCountdown,
  indexDrops,
  limitMessage,
  lineKey,
  MAX_LINE_QTY,
  type Sale,
  saleLabel,
  saleNote,
  saleOf,
} from "./availability";
import type { Drop } from "./types";

const NOW = Date.parse("2026-12-28T12:00:00Z");
const HOUR = 3_600_000;
const at = (hours: number) => new Date(NOW + hours * HOUR).toISOString();

const drop = (over: Partial<Drop> = {}): Drop => ({
  id: "drop",
  name: "Winter Drop 01",
  note: "",
  starts_at: at(-1),
  ends_at: at(2),
  max_per_order: null,
  ...over,
});
const product = (over: Partial<{ stock: Record<string, number> | null; drop_id: string | null }> = {}) => ({
  id: "coat",
  sizes: ["S", "M", "L"],
  stock: null,
  drop_id: null,
  ...over,
});
const NO_DROPS = indexDrops([]);

describe("saleOf", () => {
  it("keeps an untracked product without a drop on sale", () => {
    expect(saleOf(product(), NO_DROPS, NOW)).toEqual({ state: "open", drop: null, changesAt: null });
  });

  it("is sold out only when every size is", () => {
    expect(saleOf(product({ stock: { S: 0, M: 0, L: 1 } }), NO_DROPS, NOW).state).toBe("open");
    expect(saleOf(product({ stock: { S: 0, M: 0, L: 0 } }), NO_DROPS, NOW).state).toBe("sold-out");
  });

  it("opens at the first instant of the drop and closes at the last", () => {
    const window = drop({ starts_at: at(0), ends_at: at(1) });
    const drops = indexDrops([window]);
    const released = product({ drop_id: "drop" });
    expect(saleOf(released, drops, NOW - 1)).toEqual({ state: "upcoming", drop: window, changesAt: NOW });
    expect(saleOf(released, drops, NOW)).toEqual({ state: "open", drop: window, changesAt: NOW + HOUR });
    expect(saleOf(released, drops, NOW + HOUR).state).toBe("ended");
  });

  it("does not sell a product whose drop is unknown", () => {
    expect(saleOf(product({ drop_id: "gone" }), NO_DROPS, NOW)).toEqual({ state: "ended", drop: null, changesAt: null });
  });
});

describe("bagLimit", () => {
  it("is the API's line limit without stock or a drop", () => {
    expect(bagLimit([], product(), "M", NO_DROPS, NOW)).toEqual({ max: MAX_LINE_QTY, reason: "line-limit" });
  });

  it("stops at the units left", () => {
    expect(bagLimit([], product({ stock: { S: 0, M: 2, L: 9 } }), "M", NO_DROPS, NOW)).toEqual({ max: 2, reason: "stock" });
    expect(bagLimit([], product({ stock: { S: 0, M: 2, L: 9 } }), "S", NO_DROPS, NOW)).toEqual({ max: 0, reason: "sold-out" });
  });

  it("counts a drop's limit across the product's sizes", () => {
    const drops = indexDrops([drop({ max_per_order: 2 })]);
    const lines = [
      { productId: "coat", size: "S", qty: 1 },
      { productId: "other", size: "M", qty: 5 },
    ];
    expect(bagLimit(lines, product({ drop_id: "drop" }), "M", drops, NOW)).toEqual({ max: 1, reason: "drop-limit" });
    expect(bagLimit(lines, product({ drop_id: "drop" }), "S", drops, NOW)).toEqual({ max: 2, reason: "drop-limit" });
  });
});

describe("findLineIssues", () => {
  const line = (size: string, qty: number) => ({ productId: "coat", size, qty });
  const check = (lines: ReturnType<typeof line>[], item: ReturnType<typeof product>, drops = NO_DROPS) =>
    Object.fromEntries(findLineIssues(lines, new Map([["coat", item]]), drops, NOW));

  it("accepts lines within stock and ignores products it does not know", () => {
    expect(check([line("M", 2)], product({ stock: { S: 0, M: 2, L: 0 } }))).toEqual({});
    expect(findLineIssues([line("M", 1)], new Map(), NO_DROPS, NOW).size).toBe(0);
  });

  it("says how many can be ordered, or that the size is gone", () => {
    const issues = check([line("M", 3), line("S", 1)], product({ stock: { S: 0, M: 2, L: 4 } }));
    expect(issues[lineKey(line("M", 3))]).toEqual({ max: 2, message: "Only 2 left in M" });
    expect(issues[lineKey(line("S", 1))]).toEqual({ max: 0, message: "Sold out in S" });
  });

  it("spends a drop's limit in line order and names the whole limit", () => {
    const drops = indexDrops([drop({ max_per_order: 2 })]);
    const issues = check([line("S", 1), line("M", 2)], product({ drop_id: "drop" }), drops);
    expect(issues).toEqual({ [lineKey(line("M", 2))]: { max: 1, message: "Limit 2 per order" } });
  });

  it("refuses products before and after their drop", () => {
    const item = product({ drop_id: "drop" });
    expect(check([line("M", 1)], item, indexDrops([drop({ starts_at: at(1) })]))).toEqual({
      "coat:M": { max: 0, message: "Not released yet" },
    });
    expect(check([line("M", 1)], item, indexDrops([drop({ ends_at: at(-0.5) })]))).toEqual({
      "coat:M": { max: 0, message: "No longer on sale" },
    });
  });
});

describe("limitMessage", () => {
  it("leaves the size out when there is only one", () => {
    expect(limitMessage({ max: 0, reason: "sold-out" }, "One size")).toBe("Sold out");
    expect(limitMessage({ max: 1, reason: "stock" }, "One size")).toBe("Only 1 left");
  });
});

describe("defaultSize", () => {
  const sizes = ["S", "M", "L", "XL"];
  const pick = (stock: Record<string, number> | null, category = "tops", offered = sizes) =>
    defaultSize({ category, sizes: offered, stock }, "M");

  it("prefers M, then the closest size in stock, larger first", () => {
    expect(pick(null)).toBe("M");
    expect(pick({ S: 3, M: 0, L: 3, XL: 3 })).toBe("L");
    expect(pick({ S: 3, M: 0, L: 0, XL: 3 })).toBe("S");
    expect(pick({ S: 0, M: 0, L: 0, XL: 0 })).toBeNull();
  });

  it("takes the only size of a one-size piece and never guesses a shoe size", () => {
    expect(pick(null, "accessories", ["One size"])).toBe("One size");
    expect(pick(null, "footwear", ["41", "42"])).toBeNull();
  });
});

describe("countdowns", () => {
  it("shows days first, then a clock on the last day", () => {
    expect(formatCountdown(2 * 24 * HOUR + 4 * HOUR + 12 * 60_000 + 5000)).toBe("2d 04h 12m");
    expect(formatCountdown(24 * HOUR)).toBe("1d 00h 00m");
    expect(formatCountdown(4 * HOUR + 12 * 60_000 + 33_000)).toBe("04:12:33");
    expect(formatCountdown(400)).toBe("00:00:01");
    expect(formatCountdown(-5000)).toBe("00:00:00");
  });

  it("words each state, with and without a clock", () => {
    const sale = (over: Partial<Sale>): Sale => ({ state: "open", drop: null, changesAt: null, ...over });
    expect(saleLabel(sale({}), NOW)).toBeNull();
    expect(saleNote(sale({}))).toBeNull();
    const live = sale({ drop: drop(), changesAt: NOW + 2 * HOUR });
    expect(saleLabel(live, NOW)).toBe("Ends in 02:00:00");
    expect(saleNote(live)).toBe("Limited drop");
    const next = sale({ state: "upcoming", drop: drop(), changesAt: NOW + HOUR });
    expect(saleLabel(next, NOW)).toBe("Drops in 01:00:00");
    expect(saleNote(next)).toBe("Coming soon");
    expect(saleLabel(sale({ state: "ended", drop: drop() }), NOW)).toBe("Drop ended");
    expect(saleLabel(sale({ state: "ended" }), NOW)).toBe("Not on sale");
    expect(saleLabel(sale({ state: "sold-out" }), NOW)).toBe("Sold out");
  });
});
