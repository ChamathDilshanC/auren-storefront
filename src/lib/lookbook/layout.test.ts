/**
 * @file layout.test.ts
 * @description Tests the figure-layout math against the specification's sizing rules.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { computeFigureLayout, scaleAroundCentre } from "./layout";

const ASPECT = 1744 / 2336;
const LOOK_01 = { x0: 0.298, y0: 0.196, x1: 0.727, y1: 0.822 };

describe("computeFigureLayout", () => {
  it("makes the subject 80% of the viewport height with the feet at 90.5% on desktop", () => {
    const layout = computeFigureLayout(LOOK_01, ASPECT, 1440, 900);
    const subjectHeight = (LOOK_01.y1 - LOOK_01.y0) * layout.height;
    expect(subjectHeight).toBeCloseTo(0.8 * 900, 6);
    expect(layout.top + LOOK_01.y1 * layout.height).toBeCloseTo(0.905 * 900, 6);
    expect(layout.width).toBeCloseTo(layout.height * ASPECT, 6);
    expect(layout.isPhone).toBe(false);
  });

  it("centres the subject at 50vw", () => {
    const layout = computeFigureLayout(LOOK_01, ASPECT, 1440, 900);
    expect(layout.left + ((LOOK_01.x0 + LOOK_01.x1) / 2) * layout.width).toBeCloseTo(720, 6);
  });

  it("caps the subject width at 50% of a narrow-but-tall desktop viewport", () => {
    const layout = computeFigureLayout(LOOK_01, ASPECT, 700, 1400);
    expect(layout.subjectWidth).toBeCloseTo(350, 6);
    expect(layout.top + LOOK_01.y1 * layout.height).toBeCloseTo(0.905 * 1400, 6);
  });

  it("uses the phone rules up to 640px wide", () => {
    const layout = computeFigureLayout(LOOK_01, ASPECT, 390, 844);
    expect(layout.isPhone).toBe(true);
    expect(layout.top + LOOK_01.y1 * layout.height).toBeCloseTo(0.78 * 844, 6);
    const subjectHeight = (LOOK_01.y1 - LOOK_01.y0) * layout.height;
    expect(subjectHeight).toBeLessThanOrEqual(0.6 * 844 + 1e-6);
    expect(layout.subjectWidth).toBeLessThanOrEqual(0.62 * 390 + 1e-6);
    expect(computeFigureLayout(LOOK_01, ASPECT, 640, 900).isPhone).toBe(true);
    expect(computeFigureLayout(LOOK_01, ASPECT, 641, 900).isPhone).toBe(false);
  });
});

describe("scaleAroundCentre", () => {
  it("leaves the centre fixed and scales distances from it", () => {
    expect(scaleAroundCentre(500, 1000, 1.14)).toBe(500);
    expect(scaleAroundCentre(600, 1000, 1.5)).toBe(650);
    expect(scaleAroundCentre(400, 1000, 1)).toBe(400);
  });
});
