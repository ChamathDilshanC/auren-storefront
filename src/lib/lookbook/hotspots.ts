/**
 * @file hotspots.ts
 * @description Shoppable hotspots: builds the dot, leg and frosted tag of each garment (with its
 * drop countdown or sold-out state), runs the staggered in/out sequences and keeps one tag open
 * at a time.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { saleLabel, saleNote, unitsLeft } from "@/lib/catalog/availability";
import type { Product, TagSide } from "@/lib/catalog/types";

import {
  CHIPS_PER_ROW,
  EASE,
  EXIT,
  HOTSPOT_DOT,
  HOTSPOT_GLIDE_PX,
  HOTSPOT_LEG,
  HOTSPOT_NAME,
  HOTSPOT_OUT_MS,
  HOTSPOT_PRICE,
  HOTSPOT_STAGGER,
  HOTSPOT_TAG,
  OUT,
  TAG_CLOSE_DELAY_MS,
} from "./constants";
import { cancelAnimations, h } from "./dom";
import { chipColumns, productName } from "./format";
import type { LookbookHost } from "./host";

/** One rendered hotspot. */
export interface Spot {
  product: Product;
  el: HTMLElement;
  dot: HTMLElement;
  leg: HTMLElement;
  tag: HTMLElement;
  name: HTMLElement;
  price: HTMLElement;
}

/** The tag's clip rectangle when fully shown; generous so its shadow and focus ring survive. */
const TAG_SHOWN = "inset(-40px -40px -60px -40px)";

/** Tag clip collapsed onto the edge nearest its dot. */
function tagHidden(side: TagSide): string {
  return side === "left" ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
}

/** Text glides in from the dot side: tags on the left of their dot glide leftwards. */
function glideFrom(side: TagSide): string {
  return `translateX(${side === "left" ? HOTSPOT_GLIDE_PX : -HOTSPOT_GLIDE_PX}px)`;
}

const sideOf = (spot: Spot): TagSide => (spot.el.dataset.side === "right" ? "right" : "left");

/**
 * Builds a hotspot for a product. Clicking a size chip adds that size; clicking anywhere else on
 * the tag opens the quick view (on touch, the first tap opens the size row instead). Sold-out
 * sizes are disabled, and a product that cannot be bought shows why instead of its sizes.
 * @param host - Engine capabilities.
 * @param product - The garment.
 * @param controller - Shared open/close state for the tags.
 * @returns The rendered spot.
 */
export function buildSpot(host: LookbookHost, product: Product, controller: TagController): Spot {
  const name = h("span", { className: "tag-name", children: [h("span", { text: productName(product) })] });
  const priceSpan = host.price(product.price_usd);
  const price = h("span", { className: "tag-price", children: [priceSpan] });
  const status = h("span", { className: "tag-status" });
  const main = h("button", {
    className: "tag-main",
    attrs: { type: "button", "data-cursor": "Quick view", "aria-label": `${productName(product)}, quick view` },
    children: [name, price, status],
  });
  const chips = product.sizes.map((size) => {
    const soldOut = unitsLeft(product, size) === 0;
    return h("button", {
      className: "chip",
      text: size,
      attrs: {
        type: "button",
        disabled: soldOut,
        "data-size": size,
        "data-cursor": soldOut ? "Sold out" : `Add ${size}`,
        "aria-label": soldOut
          ? `${productName(product)} in size ${size} is sold out`
          : `Add ${productName(product)} in size ${size} to bag`,
      },
    });
  });
  const row = h("div", { className: "tag-chips", children: chips });
  row.style.setProperty("--cols", String(chipColumns(chips.length, CHIPS_PER_ROW.desktop)));
  row.style.setProperty("--cols-phone", String(chipColumns(chips.length, CHIPS_PER_ROW.phone)));
  const sizes = h("div", { className: "tag-sizes", attrs: { role: "group", "aria-label": "Sizes" }, children: [row] });
  const tag = h("div", { className: "tag", children: [main, h("span", { className: "tag-caret" }), sizes] });
  const dot = h("span", { className: "spot-dot", attrs: { "aria-hidden": "true" } });
  const leg = h("span", { className: "spot-leg", attrs: { "aria-hidden": "true" } });
  const el = h("div", {
    className: "spot",
    attrs: { "data-side": product.tag_side },
    children: [dot, leg, tag],
  });
  el.style.left = `${product.hotspot_x * 100}%`;
  el.style.top = `${product.hotspot_y * 100}%`;

  const spot: Spot = { product, el, dot, leg, tag, name, price };
  let lastPointer = "mouse";

  const showSale = () => {
    const sale = host.saleOf(product);
    status.textContent = saleLabel(sale, Date.now()) ?? "";
    if (el.dataset.sale === sale.state) return;
    el.dataset.sale = sale.state;
    // The name follows the state, not the countdown, so it does not change every second.
    const note = saleNote(sale);
    main.setAttribute("aria-label", `${productName(product)}${note ? `, ${note.toLowerCase()}` : ""}, quick view`);
  };
  showSale();
  if (product.drop_id) host.onTick(showSale);

  el.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && controller.open(spot), {
    signal: host.signal,
  });
  el.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && controller.scheduleClose(spot), {
    signal: host.signal,
  });
  el.addEventListener("focusin", () => controller.open(spot), { signal: host.signal });
  el.addEventListener(
    "focusout",
    (event) => {
      if (!el.contains(event.relatedTarget as Node | null)) controller.close(spot);
    },
    { signal: host.signal },
  );
  tag.addEventListener("pointerdown", (event) => (lastPointer = event.pointerType), { signal: host.signal });
  tag.addEventListener(
    "click",
    (event) => {
      const chip = (event.target as Element).closest<HTMLButtonElement>(".chip");
      if (chip?.dataset.size) {
        host.motion.animate(chip, [{ transform: "scale(1)" }, { transform: "scale(.85)" }, { transform: "scale(1)" }], {
          duration: 260,
          easing: OUT,
        });
        host.addToBag(product, chip.dataset.size, chip);
        return;
      }
      // Touch has no hover: the first tap reveals the size row, the second opens the quick view.
      if (lastPointer !== "mouse" && !el.classList.contains("is-open")) {
        controller.open(spot);
        return;
      }
      controller.close(spot);
      host.openQuickView(product);
    },
    { signal: host.signal },
  );
  return spot;
}

/** Keeps at most one tag open and debounces closing so moving between dot and tag is stable. */
export class TagController {
  private openSpot: Spot | null = null;
  private closeTimer = 0;

  /**
   * Opens a tag and closes any other.
   * @param spot - The spot to open.
   */
  open(spot: Spot): void {
    window.clearTimeout(this.closeTimer);
    if (this.openSpot && this.openSpot !== spot) this.openSpot.el.classList.remove("is-open");
    if (!spot.el.classList.contains("is-in")) return;
    spot.el.classList.add("is-open");
    this.openSpot = spot;
  }

  /**
   * Closes a tag after a short grace period.
   * @param spot - The spot the pointer left.
   */
  scheduleClose(spot: Spot): void {
    window.clearTimeout(this.closeTimer);
    this.closeTimer = window.setTimeout(() => this.close(spot), TAG_CLOSE_DELAY_MS);
  }

  /**
   * Closes a tag immediately.
   * @param spot - The spot to close.
   */
  close(spot: Spot): void {
    spot.el.classList.remove("is-open");
    if (this.openSpot === spot) this.openSpot = null;
  }

  /** Closes whichever tag is open. */
  closeAll(): void {
    window.clearTimeout(this.closeTimer);
    if (this.openSpot) this.close(this.openSpot);
  }

  /** Stops the pending close timer (engine teardown). */
  dispose(): void {
    window.clearTimeout(this.closeTimer);
  }
}

/**
 * Animates spots in, staggered: the dot pops, the leg draws, the tag wipes open from the dot side
 * and the name and price glide in.
 * @param host - Engine capabilities (motion).
 * @param spots - Spots of the arriving look.
 * @param delay - Start delay in milliseconds.
 */
export function spotsIn(host: LookbookHost, spots: Spot[], delay = 0): void {
  spots.forEach((spot, i) => {
    cancelAnimations(spot.el);
    spot.el.classList.add("is-in");
    const base = delay + i * HOTSPOT_STAGGER;
    const side = sideOf(spot);
    const timing = (step: { duration: number; delay: number }, easing = OUT): KeyframeAnimationOptions => ({
      duration: step.duration,
      delay: base + step.delay,
      easing,
      fill: "backwards",
    });
    host.motion.animate(
      spot.dot,
      [{ transform: "scale(0)" }, { transform: "scale(1.25)", offset: 0.55 }, { transform: "scale(1)" }],
      timing(HOTSPOT_DOT),
    );
    host.motion.animate(spot.leg, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], timing(HOTSPOT_LEG, EASE));
    host.motion.animate(
      spot.tag,
      [{ clipPath: tagHidden(side) }, { clipPath: TAG_SHOWN }],
      timing(HOTSPOT_TAG, EASE),
    );
    host.motion.animate(spot.name, [{ transform: glideFrom(side) }, { transform: "none" }], timing(HOTSPOT_NAME));
    host.motion.animate(spot.price, [{ transform: glideFrom(side) }, { transform: "none" }], timing(HOTSPOT_PRICE));
  });
}

/**
 * Animates spots out: the tag wipes closed, the leg retracts and the dot shrinks.
 * @param host - Engine capabilities (motion).
 * @param spots - Spots of the departing look.
 */
export function spotsOut(host: LookbookHost, spots: Spot[]): void {
  for (const spot of spots) {
    if (!spot.el.classList.contains("is-in")) continue;
    spot.el.classList.remove("is-open");
    const options: KeyframeAnimationOptions = { duration: HOTSPOT_OUT_MS, easing: EXIT, fill: "forwards" };
    host.motion.animate(spot.tag, [{ clipPath: TAG_SHOWN }, { clipPath: tagHidden(sideOf(spot)) }], options);
    host.motion.animate(spot.leg, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], options);
    host.motion.animate(spot.dot, [{ transform: "scale(1)" }, { transform: "scale(0)" }], options);
  }
}

/**
 * Returns spots to their hidden resting state (used once a look has left the screen).
 * @param spots - Spots to reset.
 */
export function resetSpots(spots: Spot[]): void {
  for (const spot of spots) {
    spot.el.classList.remove("is-in", "is-open");
    cancelAnimations(spot.el);
  }
}
