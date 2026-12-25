/**
 * @file quick-view.ts
 * @description The quick-view drawer: animated close-up crop, colour swatches, size picker,
 * add-to-bag with validation feedback, and the composition / fit / shipping accordion.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import type { Product } from "@/lib/catalog/types";

import { EASE, OUT } from "./constants";
import { createCrop } from "./crop";
import { h, q } from "./dom";
import { collabName, detailZoomLabel, pad2 } from "./format";
import type { LookbookHost } from "./host";
import type { Panel, Panels } from "./panels";

/** How long "Added ✓" and "Select a size" stay before the controls reset. */
const FEEDBACK_MS = 1700;
const BODY_REVEAL = { delay: 220, stagger: 45, duration: 800 } as const;

/** Quick view of one product, rendered fresh each time it opens. */
export class QuickView implements Panel {
  readonly usesScrim = true;
  private product: Product | null = null;
  private readonly head: HTMLElement;
  private readonly body: HTMLElement;
  private readonly closeButton: HTMLButtonElement;

  /**
   * @param host - Engine capabilities.
   * @param el - The drawer element rendered by the shell.
   * @param panels - Panel coordinator.
   */
  constructor(
    private readonly host: LookbookHost,
    readonly el: HTMLElement,
    private readonly panels: Panels,
  ) {
    this.head = q(el, "qv-head");
    this.body = q(el, "qv-body");
    this.closeButton = q<HTMLButtonElement>(el, "qv-close");
    this.closeButton.addEventListener("click", () => panels.close(), { signal: host.signal });
    panels.register(this);
  }

  /**
   * Opens the drawer for a product.
   * @param product - The product to show.
   */
  show(product: Product): void {
    this.product = product;
    this.panels.open(this);
  }

  initialFocus(): HTMLElement {
    return this.closeButton;
  }

  onOpen(): void {
    if (!this.product) return;
    this.render(this.product);
    this.body.scrollTop = 0;
    [...this.body.children].forEach((child, i) =>
      this.host.motion.animate(
        child,
        [
          { transform: "translateY(24px)", clipPath: "inset(0 0 100% 0)" },
          { transform: "none", clipPath: "inset(0 0 0 0)" },
        ],
        { duration: BODY_REVEAL.duration, delay: BODY_REVEAL.delay + i * BODY_REVEAL.stagger, easing: OUT, fill: "backwards" },
      ),
    );
  }

  private render(product: Product): void {
    const { host } = this;
    const { look, index } = host.lookOf(product);
    this.head.textContent = `${collabName(look)} — ${pad2(index + 1)}/${pad2(host.catalog.looks.length)}`;

    const crop = createCrop(look.image_url, product.hotspot_x, product.hotspot_y, product.crop_zoom, `${product.title} close-up`);
    const pan = h("div", { className: "qv-pan", children: [crop] });
    const zoom = h("div", { className: "qv-zoom", children: [pan] });
    const closeup = h("div", {
      className: "qv-closeup",
      children: [zoom, h("span", { className: "qv-detail", text: detailZoomLabel(product.crop_zoom) })],
    });
    host.motion.animate(zoom, [{ transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 1400, easing: OUT });
    if (!host.motion.reduced) {
      pan.animate([{ transform: "translate(-3%, -2%)" }, { transform: "translate(3%, 2%)" }], {
        duration: 9000,
        direction: "alternate",
        iterations: Infinity,
        easing: "ease-in-out",
      });
    }

    const swatches = product.swatches.map((colour, i) => {
      const swatch = h("button", {
        className: "swatch",
        attrs: { type: "button", "aria-label": `${product.colour_name} variant ${i + 1}`, "aria-pressed": i === 0 ? "true" : "false" },
      });
      swatch.style.setProperty("--swatch", colour);
      swatch.addEventListener("click", () => {
        for (const other of swatches) other.setAttribute("aria-pressed", String(other === swatch));
        host.motion.animate(crop, [{ filter: "brightness(1.6) blur(6px)" }, { filter: "none" }], { duration: 600, easing: OUT });
      });
      return swatch;
    });

    let selected: string | null = null;
    const guide = h("button", { className: "qv-guide", text: "Size guide", attrs: { type: "button" } });
    const sizes = product.sizes.map((size) => {
      const button = h("button", { className: "size", text: size, attrs: { type: "button", "aria-pressed": "false" } });
      button.addEventListener("click", () => {
        selected = size;
        for (const other of sizes) other.setAttribute("aria-pressed", String(other === button));
      });
      return button;
    });
    const grid = h("div", { className: "size-grid", attrs: { role: "group", "aria-label": "Size" }, children: sizes });

    const fill = h("span", { className: "qv-add-fill", attrs: { "aria-hidden": "true" } });
    const label = h("span", { className: "qv-add-label", text: "Add to bag" });
    const add = h("button", {
      className: "qv-add",
      attrs: { type: "button" },
      children: [fill, label, h("span", { className: "qv-add-price", children: [host.price(product.price_usd)] })],
    });

    const fitCare = this.details("Fit & care", [product.fit_care]);
    guide.addEventListener("click", () => {
      fitCare.open = true;
      fitCare.scrollIntoView({ behavior: host.motion.reduced ? "auto" : "smooth", block: "nearest" });
    });

    add.addEventListener("click", () => {
      if (!selected) {
        host.motion.animate(
          grid,
          [0, -8, 8, -6, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
          { duration: 460, easing: "ease-out" },
        );
        guide.textContent = "Select a size";
        guide.classList.add("is-error");
        host.later(() => {
          guide.textContent = "Size guide";
          guide.classList.remove("is-error");
        }, FEEDBACK_MS);
        return;
      }
      host.motion.animate(fill, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: 700,
        easing: EASE,
        fill: "forwards",
      });
      label.textContent = "Added ✓";
      host.addToBag(product, selected, closeup);
      host.later(() => {
        label.textContent = "Add to bag";
        for (const animation of fill.getAnimations()) animation.cancel();
      }, FEEDBACK_MS);
    });

    const settings = host.catalog.settings;
    this.body.replaceChildren(
      closeup,
      h("p", { className: "qv-code", text: `${product.code} · ${look.season}` }),
      h("h2", { className: "qv-name", text: product.title, attrs: { id: "qv-title" } }),
      h("p", { className: "qv-price", children: [host.price(product.price_usd)] }),
      h("p", { className: "qv-desc", text: product.description }),
      h("div", {
        className: "qv-row",
        children: [
          h("div", {
            className: "qv-label",
            children: [h("span", { text: "Colour" }), h("span", { className: "qv-value", text: product.colour_name })],
          }),
          h("div", { className: "swatches", children: swatches }),
        ],
      }),
      h("div", {
        className: "qv-row",
        children: [h("div", { className: "qv-label", children: [h("span", { text: "Size" }), guide] }), grid],
      }),
      add,
      h("div", {
        className: "qv-accordion",
        children: [
          this.details("Composition", [product.composition]),
          fitCare,
          this.details("Shipping", [
            `${settings.shipping_note} Free shipping over `,
            host.price(settings.free_shipping_threshold_usd),
            ", otherwise ",
            host.price(settings.shipping_fee_usd),
            ".",
          ]),
        ],
      }),
    );
  }

  private details(title: string, content: (string | Node)[]): HTMLDetailsElement {
    return h("details", {
      className: "qv-details",
      children: [
        h("summary", { children: [h("span", { text: title }), h("span", { className: "qv-plus", attrs: { "aria-hidden": "true" } })] }),
        h("p", { children: content }),
      ],
    });
  }
}
