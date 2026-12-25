/**
 * @file search.test.ts
 * @description Tests the archive search index, token filtering and counter copy on the seed.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { normalizeCatalog } from "@/lib/catalog/normalize";
import seed from "@/lib/catalog/seed-catalog.json";

import { buildSearchIndex, filterEntries, searchCounterText } from "./search";

const catalog = normalizeCatalog(seed);
if (!catalog) throw new Error("seed catalog must be valid");
const index = buildSearchIndex(catalog.looks);

describe("archive search", () => {
  it("indexes all twelve pieces in display order", () => {
    expect(index).toHaveLength(12);
    expect(index[0].product.code).toBe("AK 07");
    expect(index[0].lookIndex).toBe(0);
  });

  it("returns everything for an empty or blank query", () => {
    expect(filterEntries(index, "")).toHaveLength(12);
    expect(filterEntries(index, "   ")).toHaveLength(12);
  });

  it("matches titles, case-insensitively", () => {
    const boots = filterEntries(index, "BOOT").map((entry) => entry.product.title);
    expect(boots).toEqual(["Strap Boot", "Field Boot", "Cloud Boot"]);
  });

  it("matches collaboration, season, code and colour, requiring every token", () => {
    expect(filterEntries(index, "koda")).toHaveLength(2);
    expect(filterEntries(index, "ss27")).toHaveLength(6);
    expect(filterEntries(index, "mt 11")).toHaveLength(2);
    expect(filterEntries(index, "deep navy")).toHaveLength(1);
    expect(filterEntries(index, "boot ss27")).toHaveLength(1);
    expect(filterEntries(index, "nothing-matches")).toHaveLength(0);
  });
});

describe("searchCounterText", () => {
  it("describes the archive or the matches", () => {
    expect(searchCounterText(12, 5, "")).toBe("12 PIECES ACROSS 5 LOOKS");
    expect(searchCounterText(3, 5, " boot ")).toBe('3 PIECES MATCHING "BOOT"');
    expect(searchCounterText(1, 5, "cape")).toBe('1 PIECE MATCHING "CAPE"');
    expect(searchCounterText(1, 1, "")).toBe("1 PIECE ACROSS 1 LOOK");
  });
});
