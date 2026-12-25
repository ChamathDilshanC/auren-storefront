/**
 * @file feedback.ts
 * @description Add-to-bag feedback: the thumbnail that flies along an arc into the "Bag"
 * label, the toast pill, and masked label rolls used across the chrome.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { EXIT, FLY, FLY_EASE, OUT, TOAST_MS } from "./constants";
import { createCrop } from "./crop";
import { finished, h, type Motion } from "./dom";

/** Inputs of {@link flyToBag}. */
export interface FlyRequest {
  src: string;
  x: number;
  y: number;
  zoom: number;
  from: DOMRect;
  to: DOMRect;
}

/**
 * Flies a crop thumbnail from a source rectangle to the bag label: up through a lifted, tilted
 * midpoint and down to a tiny circle.
 * @param motion - Shared animation helper.
 * @param container - Where the flying element is appended (fixed positioning).
 * @param request - Image crop and the start/end rectangles.
 * @returns Resolves when the thumbnail lands.
 */
export async function flyToBag(motion: Motion, container: HTMLElement, request: FlyRequest): Promise<void> {
  const crop = createCrop(request.src, request.x, request.y, request.zoom * FLY.zoomFactor);
  const flyer = h("div", { className: "flyer", attrs: { "aria-hidden": "true" }, children: [crop] });
  container.append(flyer);
  const startX = request.from.left + request.from.width / 2 - FLY.width / 2;
  const startY = request.from.top + request.from.height / 2 - FLY.height / 2;
  const endX = request.to.left + request.to.width / 2 - FLY.width / 2;
  const endY = request.to.top + request.to.height / 2 - FLY.height / 2;
  const midX = (startX + endX) / 2;
  const midY = Math.min(startY, endY) - FLY.lift;
  const animation = motion.animate(
    flyer,
    [
      { transform: `translate3d(${startX}px, ${startY}px, 0) scale(1)`, borderRadius: "2px" },
      { transform: `translate3d(${midX}px, ${midY}px, 0) scale(.7) rotate(-8deg)`, borderRadius: "6px", offset: 0.45 },
      { transform: `translate3d(${endX}px, ${endY}px, 0) scale(.08)`, borderRadius: "50%" },
    ],
    { duration: FLY.duration, easing: FLY_EASE, fill: "forwards" },
  );
  await finished(animation);
  flyer.remove();
}

/** The black pill toast. */
export class Toast {
  private timer = 0;

  /**
   * @param el - Toast element (`role="status"`).
   * @param text - Element receiving the message.
   */
  constructor(
    private readonly el: HTMLElement,
    private readonly text: HTMLElement,
  ) {}

  /**
   * Shows a message for 2.2 s, replacing any message already showing.
   * @param message - Text to show.
   */
  show(message: string): void {
    window.clearTimeout(this.timer);
    this.text.textContent = message;
    this.el.classList.add("is-on");
    this.timer = window.setTimeout(() => this.el.classList.remove("is-on"), TOAST_MS);
  }

  /** Clears the hide timer (teardown). */
  dispose(): void {
    window.clearTimeout(this.timer);
    this.el.classList.remove("is-on");
  }
}

/** Timing of a masked roll. */
export interface RollTiming {
  outMs: number;
  inMs: number;
  delay?: number;
  /** Distance in percent of the element's own height. */
  distance?: number;
}

/**
 * Rolls masked text: the inner element leaves, `update` swaps the content, and it re-enters
 * from the opposite side. `update` should read current state so overlapping rolls converge.
 * @param motion - Shared animation helper.
 * @param inner - The element inside an overflow-hidden mask.
 * @param update - Applies the new content.
 * @param dir - 1 rolls upwards (next), -1 downwards (previous).
 * @param timing - Durations and distance.
 * @returns Resolves when the new content has settled.
 */
export async function rollMasked(
  motion: Motion,
  inner: HTMLElement,
  update: () => void,
  dir: number,
  timing: RollTiming,
): Promise<void> {
  const distance = timing.distance ?? 110;
  const leave = motion.animate(
    inner,
    [{ transform: "translateY(0)" }, { transform: `translateY(${-dir * distance}%)` }],
    { duration: timing.outMs, delay: timing.delay ?? 0, easing: EXIT, fill: "forwards" },
  );
  await finished(leave);
  update();
  const enter = motion.animate(
    inner,
    [{ transform: `translateY(${dir * distance}%)` }, { transform: "translateY(0)" }],
    { duration: timing.inMs, easing: OUT },
  );
  // Drop the parked "left" state only once the entering animation has taken over the element.
  leave.cancel();
  await finished(enter);
}
