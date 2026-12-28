/**
 * @file quick-view.ts
 * @description The quick-view drawer: animated close-up crop, the product's drop with its
 * countdown, colour swatches, size picker (sold-out sizes disabled, few-left and shoe-size
 * notes), add-to-bag with validation feedback, and the shoe size guide / composition / fit /
 * shipping accordion.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { FOOTWEAR, LOW_STOCK_UNITS, type Sale, saleLabel, unitsLeft } from "@/lib/catalog/availability";
import type { Drop, Product, ShoeSize } from "@/lib/catalog/types";

import { EASE, OUT, SIZES_PER_ROW } from "./constants";
import { createCrop } from "./crop";
import { h, q } from "./dom";
import { chipColumns, collabName, detailZoomLabel, pad2 } from "./format";
import type { LookbookHost } from "./host";
import type { Panel, Panels } from "./panels";

/** How long "Added ✓" and "Select a size" stay before the controls reset. */
const FEEDBACK_MS = 1700;
const BODY_REVEAL = { delay: 220, stagger: 45, duration: 800 } as const;

/** Quick view of one product, rendered fresh each time it opens. */
export class QuickView implements Panel {
  readonly usesScrim = true;
  private product: Product | null = null;
  /** Stops the countdown of the product shown last. */
  private stopTicking: () => void = () => undefined;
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
    const sale = host.saleOf(product);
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
    const shoeSizes =
      product.category === FOOTWEAR ? host.catalog.shoe_sizes.filter((row) => product.sizes.includes(row.eu)) : [];
    const note = h("p", { className: "qv-size-note", attrs: { "aria-live": "polite" } });
    const choose = (size: string) => {
      selected = size;
      for (const button of sizes) button.setAttribute("aria-pressed", String(button.dataset.size === size));
      const left = unitsLeft(product, size);
      const isLow = left !== null && left <= LOW_STOCK_UNITS;
      const shoe = shoeSizes.find((row) => row.eu === size);
      note.replaceChildren(
        ...(shoe ? [h("span", { text: shoeSizeText(shoe) })] : []),
        ...(isLow ? [h("span", { className: "qv-low", text: `Only ${left} left` })] : []),
      );
    };
    const sizes = product.sizes.map((size) => {
      const soldOut = unitsLeft(product, size) === 0;
      const button = h("button", {
        className: "size",
        text: size,
        attrs: {
          type: "button",
          disabled: soldOut,
          "data-size": size,
          "aria-pressed": "false",
          "aria-label": soldOut ? `${size}, sold out` : undefined,
        },
      });
      button.addEventListener("click", () => choose(size));
      return button;
    });
    // With a single size there is nothing to choose.
    if (sizes.length === 1 && !sizes[0].disabled) choose(product.sizes[0]);
    const grid = h("div", { className: "size-grid", attrs: { role: "group", "aria-label": "Size" }, children: sizes });
    grid.style.setProperty("--cols", String(chipColumns(sizes.length, SIZES_PER_ROW)));

    const fill = h("span", { className: "qv-add-fill", attrs: { "aria-hidden": "true" } });
    const label = h("span", { className: "qv-add-label", text: addLabel(sale) });
    const add = h("button", {
      className: "qv-add",
      attrs: { type: "button", disabled: sale.state !== "open" },
      children: [fill, label, h("span", { className: "qv-add-price", children: [host.price(product.price_usd)] })],
    });

    const fitCare = this.details("Fit & care", [h("p", { text: product.fit_care })]);
    const sizeTable = shoeSizes.length > 0 ? this.details("Size guide", [shoeSizeTable(shoeSizes)]) : null;
    guide.addEventListener("click", () => {
      const target = sizeTable ?? fitCare;
      target.open = true;
      target.scrollIntoView({ behavior: host.motion.reduced ? "auto" : "smooth", block: "nearest" });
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
      if (!host.addToBag(product, selected, closeup)) return;
      host.motion.animate(fill, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        duration: 700,
        easing: EASE,
        fill: "forwards",
      });
      label.textContent = "Added ✓";
      host.later(() => {
        label.textContent = addLabel(host.saleOf(product));
        for (const animation of fill.getAnimations()) animation.cancel();
      }, FEEDBACK_MS);
    });

    const settings = host.catalog.settings;
    const drop = sale.drop ? this.dropBanner(sale.drop, sale) : null;
    this.watchDrop(product, sale, drop?.status ?? null, label);
    const sections: (HTMLElement | null)[] = [
      closeup,
      h("p", { className: "qv-code", text: `${product.code} · ${look.season}` }),
      h("h2", { className: "qv-name", text: product.title, attrs: { id: "qv-title" } }),
      h("p", { className: "qv-price", children: [host.price(product.price_usd)] }),
      drop?.el ?? null,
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
        children: [
          h("div", {
            className: "qv-label",
            children: [h("span", { text: shoeSizes.length > 0 ? "EU size" : "Size" }), guide],
          }),
          grid,
          note,
        ],
      }),
      add,
      h("div", {
        className: "qv-accordion",
        children: [
          sizeTable,
          this.details("Composition", [h("p", { text: product.composition })]),
          fitCare,
          this.details("Shipping", [
            h("p", {
              children: [
                `${settings.shipping_note} Free shipping over `,
                host.price(settings.free_shipping_threshold_usd),
                ", otherwise ",
                host.price(settings.shipping_fee_usd),
                ".",
              ],
            }),
          ]),
        ],
      }),
    ];
    this.body.replaceChildren(...sections.filter((section) => section !== null));
  }

  /** The drop's name, countdown, note and rules, shown above the description. */
  private dropBanner(drop: Drop, sale: Sale): { el: HTMLElement; status: HTMLElement } {
    const status = h("span", { className: "qv-drop-status", text: saleLabel(sale, Date.now()) ?? "Live now" });
    const facts = [
      drop.note,
      sale.state === "upcoming" ? `Opens ${dropDate(drop.starts_at)}.` : "",
      drop.max_per_order === null ? "" : `Limit ${drop.max_per_order} per order.`,
    ].filter(Boolean);
    const el = h("div", {
      className: "qv-drop",
      attrs: { "data-sale": sale.state },
      children: [
        h("p", { className: "qv-drop-head", children: [h("span", { text: drop.name }), status] }),
        facts.length > 0 && h("p", { className: "qv-drop-note", text: facts.join(" ") }),
      ],
    });
    return { el, status };
  }

  /** Keeps the countdown running while the drawer is open, and redraws it when the drop opens or ends. */
  private watchDrop(product: Product, shown: Sale, status: HTMLElement | null, addText: HTMLElement): void {
    this.stopTicking();
    if (!status) return;
    this.stopTicking = this.host.onTick(() => {
      if (!this.el.classList.contains("is-open")) return this.stopTicking();
      const sale = this.host.saleOf(product);
      if (sale.state !== shown.state) return this.render(product);
      status.textContent = saleLabel(sale, Date.now()) ?? "Live now";
      if (sale.state === "upcoming") addText.textContent = addLabel(sale);
    });
  }

  private details(title: string, content: Node[]): HTMLDetailsElement {
    return h("details", {
      className: "qv-details",
      children: [
        h("summary", { children: [h("span", { text: title }), h("span", { className: "qv-plus", attrs: { "aria-hidden": "true" } })] }),
        ...content,
      ],
    });
  }
}

/** The add button's text: why the product cannot be bought, or "Add to bag". */
function addLabel(sale: Sale): string {
  return sale.state === "open" ? "Add to bag" : (saleLabel(sale, Date.now()) ?? "Not on sale");
}

/** A drop's start in the shopper's own time zone, for example "29 Dec, 23:43". */
function dropDate(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** What an EU size is elsewhere, for example "UK 8 · US men 9 · US women 10.5 · 26.5 cm foot". */
function shoeSizeText(shoe: ShoeSize): string {
  return `UK ${shoe.uk} · US men ${shoe.us_men} · US women ${shoe.us_women} · ${shoe.foot_cm} cm foot`;
}

/** The size guide of a shoe: one row per EU size the product comes in. */
function shoeSizeTable(rows: readonly ShoeSize[]): HTMLElement {
  const headings = ["EU", "UK", "US men", "US women", "Foot (cm)"];
  return h("table", {
    className: "qv-table",
    children: [
      h("thead", {
        children: [h("tr", { children: headings.map((text) => h("th", { text, attrs: { scope: "col" } })) })],
      }),
      h("tbody", {
        children: rows.map((row) =>
          h("tr", {
            children: [
              h("th", { text: row.eu, attrs: { scope: "row" } }),
              ...[row.uk, row.us_men, row.us_women].map((value) => h("td", { text: String(value) })),
              h("td", { text: row.foot_cm.toFixed(1) }),
            ],
          }),
        ),
      }),
    ],
  });
}
