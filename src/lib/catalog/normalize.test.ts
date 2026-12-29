/**
 * @file normalize.test.ts
 * @description Tests boundary validation of catalog JSON: the seed, published-only filtering,
 * ordering, the default currency, exchange-rate metadata, stock, drops and shoe sizes (and
 * payloads from before they existed), and rejection of unusable payloads.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import { describe, expect, it } from "vitest";

import { normalizeCatalog } from "./normalize";
import seed from "./seed-catalog.json";

const clone = <T>(value: T): T => structuredClone(value);

describe("normalizeCatalog", () => {
  it("accepts the bundled seed: 5 looks, 12 products, 5 currencies, LKR by default", () => {
    const catalog = normalizeCatalog(seed);
    expect(catalog?.looks).toHaveLength(5);
    expect(catalog?.looks.flatMap((look) => look.products)).toHaveLength(12);
    expect(catalog?.currencies.map((currency) => currency.code)).toEqual(["LKR", "USD", "EUR", "GBP", "JPY"]);
    expect(catalog?.settings.store_name).toBe("AUREN");
    expect(catalog?.settings.default_currency).toBe("LKR");
    expect(catalog?.settings.live_exchange_rates).toBe(true);
    expect(catalog?.exchange_rates).toEqual({ source: "stored", as_of: null });
  });

  it("falls back to USD when the default currency is missing, malformed or inactive", () => {
    const missing = clone(seed) as unknown as { settings: Record<string, unknown> };
    delete missing.settings.default_currency;
    expect(normalizeCatalog(missing)?.settings.default_currency).toBe("USD");

    const malformed = clone(seed);
    malformed.settings.default_currency = "rupees";
    expect(normalizeCatalog(malformed)?.settings.default_currency).toBe("USD");

    const inactive = clone(seed);
    inactive.currencies[0].is_active = false;
    expect(normalizeCatalog(inactive)?.settings.default_currency).toBe("USD");
  });

  it("reads live exchange-rate metadata and ignores anything else", () => {
    const live = { ...clone(seed), exchange_rates: { source: "live", as_of: "2026-12-27" } };
    expect(normalizeCatalog(live)?.exchange_rates).toEqual({ source: "live", as_of: "2026-12-27" });
    const odd = { ...clone(seed), exchange_rates: { source: "guess", as_of: 7 } };
    expect(normalizeCatalog(odd)?.exchange_rates).toEqual({ source: "stored", as_of: null });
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
    raw.currencies[4].is_active = false;
    raw.looks[2].sort_order = 0;
    const catalog = normalizeCatalog(raw);
    expect(catalog?.looks).toHaveLength(4);
    expect(catalog?.looks[0].slug).toBe("morrow-tekton");
    expect(catalog?.looks.find((look) => look.slug === "asker-koda")?.products).toHaveLength(1);
    expect(catalog?.currencies.map((currency) => currency.code)).toEqual(["LKR", "USD", "EUR", "GBP"]);
  });

  it("drops malformed products but keeps the rest of the catalog", () => {
    const raw = clone(seed) as unknown as { looks: { products: Record<string, unknown>[] }[] };
    raw.looks[0].products[0].price_usd = "free";
    const catalog = normalizeCatalog(raw);
    expect(catalog?.looks[0].products).toHaveLength(1);
  });

  it("keeps payloads from before stock and drops: untracked, always on sale", () => {
    const old = clone(seed) as unknown as { looks: { products: Record<string, unknown>[] }[] };
    delete old.looks[0].products[0].category;
    const catalog = normalizeCatalog(old);
    expect(catalog?.looks[0].products[0]).toMatchObject({ category: "tops", track_stock: false, stock: null, drop_id: null });
    expect(catalog?.drops).toEqual([]);
    expect(catalog?.shoe_sizes).toEqual([]);
  });

  it("reads stock for the offered sizes only and treats a missing size as sold out", () => {
    const raw = clone(seed) as unknown as { looks: { products: Record<string, unknown>[] }[] };
    Object.assign(raw.looks[0].products[0], { track_stock: true, stock: { S: 2, M: -1, XXL: 4 } });
    Object.assign(raw.looks[0].products[1], { track_stock: true, stock: null });
    const products = normalizeCatalog(raw)?.looks[0].products;
    expect(products?.[0].stock).toEqual({ S: 2, M: 0, L: 0, XL: 0 });
    // The API sends null when it could not read stock; the order itself is still checked.
    expect(products?.[1].stock).toBeNull();
  });

  it("reads drops and shoe sizes, dropping malformed entries", () => {
    const window = { id: "d1", name: "Drop 01", starts_at: "2026-12-28T10:00:00Z" };
    const row = { eu: "42", uk: 8, us_men: 9, us_women: 10.5, foot_cm: 26.5 };
    const catalog = normalizeCatalog({
      ...clone(seed),
      drops: [
        { ...window, note: "One run.", ends_at: null, max_per_order: 2 },
        { ...window, id: "d2", starts_at: "soon" },
        { ...window, id: "d3", ends_at: "later" },
      ],
      size_guide: { categories: [], footwear: [row, { eu: "43" }] },
    });
    expect(catalog?.drops).toEqual([{ ...window, note: "One run.", ends_at: null, max_per_order: 2 }]);
    expect(catalog?.shoe_sizes).toEqual([row]);
  });

  it("rejects payloads without settings, lists or any published look", () => {
    expect(normalizeCatalog(null)).toBeNull();
    expect(normalizeCatalog({ looks: [], currencies: [] })).toBeNull();
    const raw = clone(seed);
    for (const look of raw.looks) look.is_published = false;
    expect(normalizeCatalog(raw)).toBeNull();
  });
});
