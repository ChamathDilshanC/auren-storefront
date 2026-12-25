/**
 * @file crop.test.ts
 * @description Tests the crop helper geometry and the element it builds.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { createCrop, cropStyle } from "./crop";

describe("cropStyle", () => {
  it("sizes the image to zoom × 100% and translates the point to the centre", () => {
    expect(cropStyle(0.44, 0.38, 2.6)).toEqual({ width: "260%", transform: "translate(-44%, -38%)" });
  });

  it("rounds away floating-point noise", () => {
    expect(cropStyle(0.57, 0.7, 2.8 * 0.8)).toEqual({ width: "224%", transform: "translate(-57%, -70%)" });
  });
});

describe("createCrop", () => {
  it("builds a .crop container with a non-draggable image", () => {
    const crop = createCrop("https://example.test/look.webp", 0.5, 0.25, 2, "Close-up");
    expect(crop.className).toBe("crop");
    const img = crop.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://example.test/look.webp");
    expect(img?.alt).toBe("Close-up");
    expect(img?.draggable).toBe(false);
    expect(img?.style.width).toBe("200%");
    expect(img?.style.transform).toBe("translate(-50%, -25%)");
  });
});
