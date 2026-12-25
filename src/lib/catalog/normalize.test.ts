/**
 * @file normalize.test.ts
 * @description Tests boundary validation of catalog JSON: the seed, published-only filtering,
 * ordering, and rejection of unusable payloads.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/catalog
 */

import { describe, expect, it } from "vitest";

import { normalizeCatalog } from "./normalize";
import seed from "./seed-catalog.json";

const clone = <T>(value: T): T => structuredClone(value);

describe("normalizeCatalog", () => {
  it("accepts the bundled seed: 5 looks, 12 products, 4 currencies", () => {
    const catalog = normalizeCatalog(seed);
    expect(catalog?.looks).toHaveLength(5);
    expect(catalog?.looks.flatMap((look) => look.products)).toHaveLength(12);
    expect(catalog?.currencies.map((currency) => currency.code)).toEqual(["USD", "EUR", "GBP", "JPY"]);
    expect(catalog?.settings.store_name).toBe("AUREN");
  });

  it("fills look_id from the parent look when the payload nests products", () => {
    const catalog = normalizeCatalog(seed);
    const look = catalog?.looks[0];
    expect(look?.products.every((product) => product.look_id === look.id)).toBe(true);
  });

  it("drops unpublished looks, products and inactive currencies, and sorts by sort_order", () => {
    const raw = clone(seed);
    raw.looks[1].is_published = false;
    raw.looks[0].products[1].is_published = false;
    raw.currencies[3].is_active = false;
    raw.looks[2].sort_order = 0;
    const catalog = normalizeCatalog(raw);
    expect(catalog?.looks).toHaveLength(4);
    expect(catalog?.looks[0].slug).toBe("morrow-tekton");
    expect(catalog?.looks.find((look) => look.slug === "asker-koda")?.products).toHaveLength(1);
    expect(catalog?.currencies.map((currency) => currency.code)).toEqual(["USD", "EUR", "GBP"]);
  });

  it("drops malformed products but keeps the rest of the catalog", () => {
    const raw = clone(seed) as unknown as { looks: { products: Record<string, unknown>[] }[] };
    raw.looks[0].products[0].price_usd = "free";
    const catalog = normalizeCatalog(raw);
    expect(catalog?.looks[0].products).toHaveLength(1);
  });

  it("rejects payloads without settings, lists or any published look", () => {
    expect(normalizeCatalog(null)).toBeNull();
    expect(normalizeCatalog({ looks: [], currencies: [] })).toBeNull();
    const raw = clone(seed);
    for (const look of raw.looks) look.is_published = false;
    expect(normalizeCatalog(raw)).toBeNull();
  });
});
