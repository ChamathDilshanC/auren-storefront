/**
 * @file crop.ts
 * @description The crop helper used for every thumbnail: shows a zoomed region of a look
 * image centred on a hotspot point, so no extra product images are needed.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

/** Inline styles that centre point (x, y) of an image zoomed `zoom` times inside its box. */
export interface CropStyle {
  width: string;
  transform: string;
}

/**
 * Computes the crop transform: the image is `zoom × 100 %` of the container width, placed at
 * left/top 50 % and translated back by the point's own fraction of the image size.
 * @param x - Point x as a fraction of the image width.
 * @param y - Point y as a fraction of the image height.
 * @param zoom - Magnification relative to the container width.
 * @returns Width and transform values.
 * @example
 * cropStyle(0.44, 0.38, 2.6); // { width: "260%", transform: "translate(-44%, -38%)" }
 */
export function cropStyle(x: number, y: number, zoom: number): CropStyle {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    width: `${round(zoom * 100)}%`,
    transform: `translate(${round(-x * 100)}%, ${round(-y * 100)}%)`,
  };
}

/**
 * Builds a crop element (`.crop` > `img`).
 * @param src - Look image URL.
 * @param x - Point x fraction.
 * @param y - Point y fraction.
 * @param zoom - Magnification.
 * @param alt - Accessible text; empty for decorative thumbnails.
 * @returns The crop container.
 */
export function createCrop(src: string, x: number, y: number, zoom: number, alt = ""): HTMLDivElement {
  const box = document.createElement("div");
  box.className = "crop";
  const img = document.createElement("img");
  const style = cropStyle(x, y, zoom);
  img.src = src;
  img.alt = alt;
  img.decoding = "async";
  img.draggable = false;
  img.style.width = style.width;
  img.style.transform = style.transform;
  box.append(img);
  return box;
}
