/**
 * @file placement.ts
 * @description Pure tag-placement rule that keeps hotspot tags on screen: keep the preferred
 * side if it fits, otherwise flip, otherwise shift the tag inside the margin.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import type { TagSide } from "@/lib/catalog/types";

/** Inputs of the placement rule, all in on-screen pixels. */
export interface TagPlacementInput {
  anchorX: number;
  preferred: TagSide;
  tagWidth: number;
  offset: number;
  viewportWidth: number;
  margin: number;
}

/** Where to draw the tag and how far to nudge it horizontally. */
export interface TagPlacement {
  side: TagSide;
  shift: number;
}

/**
 * Decides on which side of its dot a tag is drawn.
 * @param input - Anchor position, preferred side, tag geometry and viewport.
 * @returns The side and a horizontal shift (0 unless neither side fits).
 * @example
 * placeTag({ anchorX: 100, preferred: "left", tagWidth: 186, offset: 40, viewportWidth: 1440, margin: 12 });
 * // → { side: "right", shift: 0 }
 */
export function placeTag(input: TagPlacementInput): TagPlacement {
  const { anchorX, preferred, tagWidth, offset, viewportWidth, margin } = input;
  const leftEdge = anchorX - offset - tagWidth;
  const rightEdge = anchorX + offset + tagWidth;
  const fits: Record<TagSide, boolean> = {
    left: leftEdge >= margin,
    right: rightEdge <= viewportWidth - margin,
  };
  if (fits[preferred]) return { side: preferred, shift: 0 };
  const other: TagSide = preferred === "left" ? "right" : "left";
  if (fits[other]) return { side: other, shift: 0 };

  // Neither side fits: use the roomier side and slide the tag back inside the margin.
  const roomLeft = anchorX - margin;
  const roomRight = viewportWidth - margin - anchorX;
  if (roomLeft >= roomRight) return { side: "left", shift: margin - leftEdge };
  return { side: "right", shift: viewportWidth - margin - rightEdge };
}
