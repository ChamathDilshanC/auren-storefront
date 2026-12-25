/**
 * @file placement.test.ts
 * @description Tests the keep-tags-on-screen rule: keep, flip, or shift within the margin.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { placeTag } from "./placement";

const base = { tagWidth: 186, offset: 40, viewportWidth: 1440, margin: 12 } as const;

describe("placeTag", () => {
  it("keeps the preferred side when it fits", () => {
    expect(placeTag({ ...base, anchorX: 700, preferred: "left" })).toEqual({ side: "left", shift: 0 });
    expect(placeTag({ ...base, anchorX: 700, preferred: "right" })).toEqual({ side: "right", shift: 0 });
  });

  it("flips to the other side when the preferred side would leave the screen", () => {
    expect(placeTag({ ...base, anchorX: 100, preferred: "left" })).toEqual({ side: "right", shift: 0 });
    expect(placeTag({ ...base, anchorX: 1380, preferred: "right" })).toEqual({ side: "left", shift: 0 });
  });

  it("treats the margin edge as fitting", () => {
    // Left edge lands exactly on the 12px margin.
    expect(placeTag({ ...base, anchorX: 12 + 186 + 40, preferred: "left" })).toEqual({ side: "left", shift: 0 });
  });

  it("shifts the tag inside the margin when neither side fits", () => {
    const narrow = { ...base, viewportWidth: 300 };
    const left = placeTag({ ...narrow, anchorX: 170, preferred: "right" });
    expect(left.side).toBe("left");
    expect(170 - 40 - 186 + left.shift).toBe(12);
    const right = placeTag({ ...narrow, anchorX: 120, preferred: "left" });
    expect(right.side).toBe("right");
    expect(120 + 40 + 186 + right.shift).toBe(300 - 12);
  });
});
