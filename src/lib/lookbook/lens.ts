/**
 * @file lens.ts
 * @description The press-and-hold magnifier: a circular lens that follows the pointer and
 * shows the look image at 2.4× its on-screen size, centred on the point under the cursor.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { LENS } from "./constants";
import { h, q } from "./dom";

/** The hold-to-zoom lens. */
export class Lens {
  private readonly el: HTMLElement;
  private readonly img: HTMLImageElement;
  private source: HTMLImageElement | null = null;

  /**
   * @param root - Lookbook root containing the lens markup.
   */
  constructor(root: HTMLElement) {
    this.el = q(root, "lens");
    this.img = h("img", { attrs: { alt: "", draggable: "false" } });
    const inner = q(root, "lens-inner");
    // A remount (Strict Mode, Fast Refresh) must not stack a second image.
    inner.querySelectorAll("img").forEach((node) => node.remove());
    inner.prepend(this.img);
  }

  /** Whether the lens is showing. */
  get isOpen(): boolean {
    return this.source !== null;
  }

  /**
   * Opens the lens over an image.
   * @param source - The on-screen look image.
   * @param x - Pointer x (viewport px).
   * @param y - Pointer y (viewport px).
   */
  open(source: HTMLImageElement, x: number, y: number): void {
    this.source = source;
    this.img.src = source.currentSrc || source.src;
    this.el.classList.add("is-on");
    this.move(x, y);
  }

  /**
   * Moves the lens and re-centres the magnified image on the pointer.
   * @param x - Pointer x (viewport px).
   * @param y - Pointer y (viewport px).
   */
  move(x: number, y: number): void {
    if (!this.source) return;
    // Measure every move: parallax and fullscreen scaling change the on-screen image box.
    const rect = this.source.getBoundingClientRect();
    const half = LENS.size / 2;
    this.el.style.transform = `translate3d(${x - half}px, ${y - half}px, 0)`;
    this.img.style.width = `${rect.width * LENS.zoom}px`;
    this.img.style.height = `${rect.height * LENS.zoom}px`;
    this.img.style.transform = `translate3d(${half - (x - rect.left) * LENS.zoom}px, ${half - (y - rect.top) * LENS.zoom}px, 0)`;
  }

  /** Closes the lens. */
  close(): void {
    this.source = null;
    this.el.classList.remove("is-on");
  }
}
