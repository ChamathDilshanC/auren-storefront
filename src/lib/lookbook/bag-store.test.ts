/**
 * @file bag-store.test.ts
 * @description Tests the persisted bag store, including unavailable storage.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { afterEach, describe, expect, it, vi } from "vitest";

import { BagStore } from "./bag-store";
import { STORAGE_KEYS } from "./constants";

const products = new Map([
  ["a", { sizes: ["M"] }],
  ["b", { sizes: ["L"] }],
]);

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("BagStore", () => {
  it("restores known lines and persists changes", () => {
    window.localStorage.setItem(
      STORAGE_KEYS.bag,
      JSON.stringify([
        { productId: "a", size: "M", qty: 1 },
        { productId: "removed", size: "M", qty: 1 },
      ]),
    );
    const store = new BagStore(products);
    expect(store.all).toEqual([{ productId: "a", size: "M", qty: 1 }]);
    store.add("b", "L");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEYS.bag) ?? "[]")).toHaveLength(2);
  });

  it("notifies subscribers until they unsubscribe", () => {
    const store = new BagStore(products);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.add("a", "M");
    store.setQty("a", "M", 3);
    unsubscribe();
    store.remove("a", "M");
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.all).toEqual([]);
  });

  it("keeps working when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const store = new BagStore(products);
    expect(() => store.add("a", "M")).not.toThrow();
    expect(store.all).toEqual([{ productId: "a", size: "M", qty: 1 }]);
  });
});
