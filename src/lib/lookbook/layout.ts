/**
 * @file layout.ts
 * @description Pure figure-layout math: sizes and positions a cut-out image so its subject
 * stands at a fixed height with its feet on a fixed floor line, centred on the viewport.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

/** Viewports up to this width use the phone layout rules (matches the 640 px CSS breakpoint). */
export const PHONE_MAX_WIDTH = 640;

const RULES = {
  desktop: { subjectHeight: 0.8, feetLine: 0.905, maxSubjectWidth: 0.5 },
  phone: { subjectHeight: 0.6, feetLine: 0.78, maxSubjectWidth: 0.62 },
} as const;

/** Subject bounding box as fractions of the image. */
export interface SubjectBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Pixel geometry of one figure inside the viewport. */
export interface FigureLayout {
  /** Image box left/top/width/height in viewport pixels. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Subject width in pixels (drives the floor shadow). */
  subjectWidth: number;
  /** Whether the phone rules were applied. */
  isPhone: boolean;
}

/**
 * Lays out a cut-out so the subject height is 80 % of the viewport height with the feet at
 * 90.5 % (phones: 60 % / 78 %), shrinking to keep the subject within 50 % of the viewport
 * width (phones: 62 %), and centring the subject horizontally at 50 vw.
 * @param box - Subject bounds within the image (fractions).
 * @param aspect - Image width divided by height (1744 / 2336 for the reference images).
 * @param viewportWidth - Viewport width in pixels.
 * @param viewportHeight - Viewport height in pixels.
 * @returns The image box and subject width in pixels.
 * @example
 * computeFigureLayout({ x0: .298, y0: .196, x1: .727, y1: .822 }, 1744 / 2336, 1440, 900);
 */
export function computeFigureLayout(
  box: SubjectBox,
  aspect: number,
  viewportWidth: number,
  viewportHeight: number,
): FigureLayout {
  const isPhone = viewportWidth <= PHONE_MAX_WIDTH;
  const rules = isPhone ? RULES.phone : RULES.desktop;
  const boxWidth = box.x1 - box.x0;
  const boxHeight = box.y1 - box.y0;

  let height = (rules.subjectHeight * viewportHeight) / boxHeight;
  let width = height * aspect;
  const maxSubjectWidth = rules.maxSubjectWidth * viewportWidth;
  if (boxWidth * width > maxSubjectWidth) {
    const shrink = maxSubjectWidth / (boxWidth * width);
    height *= shrink;
    width *= shrink;
  }

  // Anchor the feet (y1) to the floor line and the subject centre to the viewport centre.
  const top = rules.feetLine * viewportHeight - box.y1 * height;
  const left = viewportWidth / 2 - ((box.x0 + box.x1) / 2) * width;
  return { left, top, width, height, subjectWidth: boxWidth * width, isPhone };
}

/**
 * Maps an x coordinate through the fullscreen focus scale (origin at 50 % of the width).
 * @param x - Unscaled viewport x.
 * @param viewportWidth - Viewport width.
 * @param scale - Active scale (1 when fullscreen is off).
 * @returns The on-screen x coordinate.
 */
export function scaleAroundCentre(x: number, viewportWidth: number, scale: number): number {
  const centre = viewportWidth / 2;
  return centre + (x - centre) * scale;
}
