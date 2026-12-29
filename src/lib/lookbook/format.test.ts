/**
 * @file format.test.ts
 * @description Tests the lookbook copy helpers.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-29
 * @module storefront/lookbook
 */

import { describe, expect, it } from "vitest";

import {
  chipColumns,
  collabCaps,
  collabName,
  detailZoomLabel,
  firstSentence,
  lookTotalUsd,
  pad2,
  positionsLabel,
  productName,
  seasonsLabel,
} from "./format";

const look = { collab_primary: "Asker", collab_partner: "KODA" };

describe("format helpers", () => {
  it("pads counters", () => {
    expect(pad2(1)).toBe("01");
    expect(pad2(12)).toBe("12");
  });

  it("names products and collaborations", () => {
    expect(productName({ code: "AK 07", title: "Tech Trench" })).toBe("AK 07 Tech Trench");
    expect(collabName(look)).toBe("Asker × KODA");
    expect(collabCaps(look)).toBe("ASKER × KODA");
  });

  it("splits size chips into even rows", () => {
    expect(chipColumns(1, 6)).toBe(1);
    expect(chipColumns(4, 6)).toBe(4);
    expect(chipColumns(6, 4)).toBe(3);
    expect(chipColumns(12, 6)).toBe(6);
  });

  it("lists unique seasons in order of first appearance", () => {
    expect(seasonsLabel([{ season: "AW26" }, { season: "SS27" }, { season: "AW26" }])).toBe("AW26 / SS27");
  });

  it("totals a look and labels positions", () => {
    expect(lookTotalUsd({ products: [{ price_usd: 1240 }, { price_usd: 560 }] as never })).toBe(1800);
    expect(positionsLabel(2)).toBe("This look 2 positions");
    expect(positionsLabel(1)).toBe("This look 1 position");
  });

  it("rounds the close-up zoom label up to whole hundreds", () => {
    expect(detailZoomLabel(2.6)).toBe("DETAIL · 300%");
    expect(detailZoomLabel(3.4)).toBe("DETAIL · 400%");
    expect(detailZoomLabel(3)).toBe("DETAIL · 300%");
  });

  it("keeps the first whole sentence of a note", () => {
    expect(firstSentence("Express shipping in 2–4 days, insured. Free returns within 30 days.")).toBe(
      "Express shipping in 2–4 days, insured.",
    );
    expect(firstSentence(" Ships from approx. 2.5 kg. ")).toBe("Ships from approx. 2.5 kg.");
    expect(firstSentence("No full stop")).toBe("No full stop");
    expect(firstSentence("")).toBe("");
  });
});
