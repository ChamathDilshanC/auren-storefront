/**
 * @file search-overlay.ts
 * @description The archive search panel: live filtering of every piece, the counter line and a
 * grid of crop results that jump to their look and open its quick view.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { saleNote } from "@/lib/catalog/availability";

import { OUT } from "./constants";
import { createCrop } from "./crop";
import { h, q } from "./dom";
import { productName } from "./format";
import type { LookbookHost } from "./host";
import type { Panel, Panels } from "./panels";
import { buildSearchIndex, filterEntries, type SearchEntry, searchCounterText } from "./search";

const RESULT_REVEAL = { delay: 260, stagger: 40, duration: 760, maxStaggered: 16 } as const;
/** Search results use a slightly wider crop than the quick view. */
const RESULT_ZOOM_FACTOR = 0.9;
/** Time for the panel to wipe away before the quick view slides in for the same look. */
const SAME_LOOK_DELAY_MS = 380;

/** The search overlay panel. */
export class SearchOverlay implements Panel {
  readonly usesScrim = true;
  private readonly entries: SearchEntry[];
  private readonly input: HTMLInputElement;
  private readonly count: HTMLElement;
  private readonly grid: HTMLElement;

  /**
   * @param host - Engine capabilities.
   * @param el - The panel element rendered by the shell.
   * @param panels - Panel coordinator.
   */
  constructor(
    private readonly host: LookbookHost,
    readonly el: HTMLElement,
    private readonly panels: Panels,
  ) {
    this.entries = buildSearchIndex(host.catalog.looks);
    this.input = q<HTMLInputElement>(el, "search-input");
    this.count = q(el, "search-count");
    this.grid = q(el, "search-grid");
    q(el, "search-close").addEventListener("click", () => panels.close(), { signal: host.signal });
    this.input.addEventListener("input", () => this.render(false), { signal: host.signal });
    this.grid.addEventListener("click", (event) => this.onResultClick(event), { signal: host.signal });
    panels.register(this);
  }

  /** Opens the overlay. */
  show(): void {
    this.panels.open(this);
  }

  initialFocus(): HTMLElement {
    return this.input;
  }

  onOpen(): void {
    this.render(true);
  }

  private render(isOpening: boolean): void {
    const query = this.input.value;
    const matches = filterEntries(this.entries, query);
    this.count.textContent = searchCounterText(matches.length, this.host.catalog.looks.length, query);
    this.grid.replaceChildren(
      ...matches.map((entry) => {
        const note = saleNote(this.host.saleOf(entry.product));
        return h("button", {
          className: "result",
          attrs: {
            type: "button",
            "data-cursor": "Open",
            "data-product": entry.product.id,
            "aria-label": `${productName(entry.product)}${note ? `, ${note.toLowerCase()}` : ""}, open quick view`,
          },
          children: [
            h("span", {
              className: "result-crop",
              children: [
                createCrop(
                  entry.look.image_url,
                  entry.product.hotspot_x,
                  entry.product.hotspot_y,
                  entry.product.crop_zoom * RESULT_ZOOM_FACTOR,
                ),
              ],
            }),
            h("span", { className: "result-name", text: productName(entry.product) }),
            h("span", {
              className: "result-price",
              children: [
                this.host.price(entry.product.price_usd),
                note && h("span", { className: "result-note", text: note }),
              ],
            }),
          ],
        });
      }),
    );
    const baseDelay = isOpening ? RESULT_REVEAL.delay : 0;
    [...this.grid.children].slice(0, RESULT_REVEAL.maxStaggered).forEach((result, i) =>
      this.host.motion.animate(
        result,
        [
          { transform: "translateY(30px)", clipPath: "inset(0 0 100% 0)" },
          { transform: "none", clipPath: "inset(0 0 0 0)" },
        ],
        { duration: RESULT_REVEAL.duration, delay: baseDelay + i * RESULT_REVEAL.stagger, easing: OUT, fill: "backwards" },
      ),
    );
  }

  private onResultClick(event: MouseEvent): void {
    const result = (event.target as Element).closest<HTMLElement>("[data-product]");
    const entry = this.entries.find((item) => item.product.id === result?.dataset.product);
    if (!entry) return;
    const { host } = this;
    this.panels.close(false);
    if (entry.lookIndex === host.currentIndex()) {
      host.later(() => host.openQuickView(entry.product), SAME_LOOK_DELAY_MS);
      return;
    }
    void host.go(entry.lookIndex).then(() => host.later(() => host.openQuickView(entry.product), 0));
  }
}
