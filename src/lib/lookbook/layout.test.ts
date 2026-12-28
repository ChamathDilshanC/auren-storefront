/**
 * @file layout.test.ts
 * @description Tests the figure-layout math against the specification's sizing rules.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import { FULLSCREEN_ORIGIN_Y, FULLSCREEN_SCALE } from "./constants";
import { computeCardFigure, computeFigureLayout, INDEX_FIGURE, scaleAroundCentre } from "./layout";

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

describe("fullscreen zoom", () => {
  // Where a stage height (fraction of the viewport) lands once the layers are scaled.
  const zoomed = (y: number) => FULLSCREEN_ORIGIN_Y + (y - FULLSCREEN_ORIGIN_Y) * FULLSCREEN_SCALE;

  it("leaves headroom above the model and room below the feet", () => {
    const { top, height } = computeFigureLayout(LOOK_01, ASPECT, 1920, 916);
    const head = zoomed((top + LOOK_01.y0 * height) / 916);
    const feet = zoomed((top + LOOK_01.y1 * height) / 916);
    expect(head).toBeCloseTo(0.055, 3);
    expect(feet).toBeCloseTo(0.935, 3);
  });
});

describe("computeCardFigure", () => {
  it("stands every subject at the same height with its feet on the card's feet line", () => {
    for (const box of [LOOK_01, { x0: 0.335, y0: 0.107, x1: 0.68, y1: 0.907 }]) {
      const figure = computeCardFigure(box);
      expect((box.y1 - box.y0) * figure.height).toBeCloseTo(INDEX_FIGURE.subjectHeight, 6);
      expect(figure.top + box.y1 * figure.height).toBeCloseTo(INDEX_FIGURE.feetLine, 6);
    }
  });

  it("keeps the head of a tightly cropped image inside the card", () => {
    // A cut-out whose subject runs from the top edge to the bottom edge of the image.
    const box = { x0: 0.3104, y0: 0.0013, x1: 0.7434, y1: 0.9946 };
    const figure = computeCardFigure(box);
    const headTop = figure.top + box.y0 * figure.height;
    expect(headTop).toBeGreaterThan(0.05);
    expect(figure.centreX).toBeCloseTo((box.x0 + box.x1) / 2, 6);
  });

  it("treats a degenerate box as a short one instead of dividing by zero", () => {
    const figure = computeCardFigure({ x0: 0.4, y0: 0.5, x1: 0.6, y1: 0.5 });
    expect(Number.isFinite(figure.height)).toBe(true);
  });
});
