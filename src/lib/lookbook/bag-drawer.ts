/**
 * @file bag-drawer.ts
 * @description The bag drawer: line rows with crop thumbnails and quantity controls (stopping at
 * what stock and drops allow, with a note on lines that no longer fit), the collapsing remove
 * animation, the empty state and the subtotal / shipping / total footer with
 * the button that leads to the checkout page.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { lineKey } from "@/lib/catalog/availability";
import type { Product } from "@/lib/catalog/types";

import { computeTotals, countUnits } from "./bag";
import type { BagStore } from "./bag-store";
import { EASE, FLY, OUT } from "./constants";
import { createCrop } from "./crop";
import { h, q } from "./dom";
import { collabName, productName } from "./format";
import type { LookbookHost } from "./host";
import type { Panel, Panels } from "./panels";

const ROW_REVEAL = { delay: 200, stagger: 70, duration: 700 } as const;
const REMOVE_MS = 450;

/** The bag drawer panel. */
export class BagDrawer implements Panel {
  readonly usesScrim = true;
  private readonly title: HTMLElement;
  private readonly rows: HTMLElement;
  private readonly foot: HTMLElement;
  private readonly closeButton: HTMLButtonElement;

  /**
   * @param host - Engine capabilities.
   * @param el - The drawer element rendered by the shell.
   * @param panels - Panel coordinator.
   * @param store - Bag state.
   * @param products - Published products by id.
   */
  constructor(
    private readonly host: LookbookHost,
    readonly el: HTMLElement,
    private readonly panels: Panels,
    private readonly store: BagStore,
    private readonly products: ReadonlyMap<string, Product>,
  ) {
    this.title = q(el, "bag-title");
    this.rows = q(el, "bag-rows");
    this.foot = q(el, "bag-foot");
    this.closeButton = q<HTMLButtonElement>(el, "bag-close");
    this.closeButton.addEventListener("click", () => panels.close(), { signal: host.signal });
    this.rows.addEventListener("click", (event) => this.onRowClick(event), { signal: host.signal });
    this.foot.addEventListener(
      "click",
      (event) => {
        if ((event.target as Element).closest("[data-action=checkout]")) host.checkout();
      },
      { signal: host.signal },
    );
    panels.register(this);
  }

  /** Opens the drawer. */
  show(): void {
    this.panels.open(this);
  }

  initialFocus(): HTMLElement {
    return this.closeButton;
  }

  onOpen(): void {
    this.render();
    this.rows.querySelectorAll(".bag-row").forEach((row, i) =>
      this.host.motion.animate(
        row,
        [
          { transform: "translateX(40px)", clipPath: "inset(0 0 0 100%)" },
          { transform: "none", clipPath: "inset(0 0 0 0)" },
        ],
        { duration: ROW_REVEAL.duration, delay: ROW_REVEAL.delay + i * ROW_REVEAL.stagger, easing: OUT, fill: "backwards" },
      ),
    );
  }

  /** Re-renders after a bag change while open, keeping keyboard focus on the same control. */
  refresh(): void {
    if (!this.el.classList.contains("is-open")) return;
    const focusKey = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.key : undefined;
    this.render();
    if (focusKey) this.el.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusKey)}"]`)?.focus();
    // The control may be gone, or disabled because its line reached the limit.
    if (!this.el.contains(document.activeElement)) this.closeButton.focus();
  }

  private render(): void {
    const { host, store } = this;
    const lines = store.all;
    this.title.textContent = `Bag (${countUnits(lines)})`;

    if (lines.length === 0) {
      this.rows.replaceChildren(
        h("p", { className: "bag-empty", text: "Your bag is empty. Hover a hotspot and tap a size to add." }),
      );
      this.foot.replaceChildren();
      this.foot.hidden = true;
      return;
    }

    const issues = host.bagIssues();
    this.rows.replaceChildren(
      ...lines.flatMap((line) => {
        const product = this.products.get(line.productId);
        if (!product) return [];
        const { look } = host.lookOf(product);
        const key = lineKey(line);
        const issue = issues.get(key);
        const isFull = line.qty >= host.bagLimit(product, line.size).max;
        const control = (action: string, text: string, label: string, disabled = false) =>
          h("button", {
            className: action === "remove" ? "bag-remove" : "qty-btn",
            text,
            attrs: {
              type: "button",
              disabled,
              "data-action": action,
              "data-id": line.productId,
              "data-size": line.size,
              "data-key": `${action}:${key}`,
              "aria-label": label,
            },
          });
        return [
          h("div", {
            className: "bag-row",
            children: [
              h("div", {
                className: "bag-thumb",
                children: [createCrop(look.image_url, product.hotspot_x, product.hotspot_y, product.crop_zoom * FLY.zoomFactor)],
              }),
              h("div", {
                className: "bag-info",
                children: [
                  h("p", { className: "bag-name", text: productName(product) }),
                  h("p", { className: "bag-meta", text: `${collabName(look)} · ${product.colour_name} · ${line.size}` }),
                  issue && h("p", { className: "bag-issue", text: issue.message }),
                  h("div", {
                    className: "bag-qty",
                    children: [
                      control("dec", "−", `Decrease quantity of ${productName(product)}`),
                      h("span", { className: "qty-n", text: String(line.qty), attrs: { "aria-label": `Quantity ${line.qty}` } }),
                      control("inc", "+", `Increase quantity of ${productName(product)}`, isFull),
                    ],
                  }),
                ],
              }),
              h("div", {
                className: "bag-side",
                children: [
                  h("p", { className: "bag-price", children: [host.price(product.price_usd * line.qty)] }),
                  control("remove", "Remove", `Remove ${productName(product)} from bag`),
                ],
              }),
            ],
          }),
        ];
      }),
    );

    const totals = computeTotals(lines, this.products, host.catalog.settings);
    const row = (label: string, value: Node | string, className = "bag-sum") =>
      h("div", { className, children: [h("span", { text: label }), h("span", { children: [value] })] });
    this.foot.hidden = false;
    this.foot.replaceChildren(
      row("Subtotal", host.price(totals.subtotal)),
      row("Shipping", totals.isFreeShipping ? "Free" : host.price(totals.shipping)),
      row("Total", host.price(totals.total), "bag-sum bag-total"),
      h("button", {
        className: "bag-checkout",
        text: "Checkout →",
        attrs: { type: "button", "data-action": "checkout" },
      }),
    );
  }

  private onRowClick(event: MouseEvent): void {
    const button = (event.target as Element).closest<HTMLButtonElement>("[data-action]");
    const id = button?.dataset.id;
    const size = button?.dataset.size;
    if (!button || !id || !size) return;
    const line = this.store.all.find((item) => item.productId === id && item.size === size);
    if (!line) return;
    if (button.dataset.action === "inc") this.store.setQty(id, size, line.qty + 1);
    if (button.dataset.action === "dec") this.store.setQty(id, size, line.qty - 1);
    if (button.dataset.action === "remove") {
      const row = button.closest<HTMLElement>(".bag-row");
      if (!row) return this.store.remove(id, size);
      button.disabled = true;
      const animation = this.host.motion.animate(
        row,
        [
          { height: `${row.offsetHeight}px`, transform: "none" },
          { height: "0px", paddingTop: "0px", paddingBottom: "0px", marginTop: "0px", transform: "translateX(40px)" },
        ],
        { duration: REMOVE_MS, easing: EASE, fill: "forwards" },
      );
      void animation.finished.then(
        () => this.store.remove(id, size),
        () => this.store.remove(id, size),
      );
    }
  }
}
