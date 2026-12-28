/**
 * @file index-overlay.ts
 * @description The full-screen index of every look: tall model cards with numbers and meta,
 * the active look outlined, and a click that jumps to the chosen look.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import { OUT } from "./constants";
import { h, q } from "./dom";
import { collabName, pad2, seasonsLabel } from "./format";
import type { LookbookHost } from "./host";
import { computeCardFigure } from "./layout";
import type { Panel, Panels } from "./panels";

const CARD_REVEAL = { delay: 300, stagger: 70, duration: 1200 } as const;

/** The index overlay panel. */
export class IndexOverlay implements Panel {
  readonly usesScrim = false;
  private readonly cards: HTMLButtonElement[];
  private readonly closeButton: HTMLButtonElement;

  /**
   * Builds one card per look (once; only the active outline changes later).
   * @param host - Engine capabilities.
   * @param el - The panel element rendered by the shell.
   * @param panels - Panel coordinator.
   */
  constructor(
    private readonly host: LookbookHost,
    readonly el: HTMLElement,
    private readonly panels: Panels,
  ) {
    const { looks } = host.catalog;
    q(el, "index-title").textContent = `Index — ${seasonsLabel(looks)} collaborations`;
    this.closeButton = q<HTMLButtonElement>(el, "index-close");
    this.closeButton.addEventListener("click", () => panels.close(), { signal: host.signal });

    this.cards = looks.map((look, index) => {
      const img = h("img", {
        attrs: { src: look.image_url, alt: "", decoding: "async", draggable: "false" },
      });
      // Size and place the image from its subject box, so every model stands at the same size
      // and a tightly cropped image keeps its head inside the card.
      const figure = computeCardFigure({ x0: look.box_x0, y0: look.box_y0, x1: look.box_x1, y1: look.box_y1 });
      img.style.setProperty("--cx", String(figure.centreX));
      img.style.setProperty("--fig-h", String(figure.height));
      img.style.setProperty("--fig-top", String(figure.top));
      const card = h("button", {
        className: "idx-card",
        attrs: { type: "button", "data-cursor": "View", "aria-label": `Look ${pad2(index + 1)}, ${collabName(look)}` },
        children: [
          h("span", { className: "idx-fig", children: [img] }),
          h("span", { className: "idx-num", text: pad2(index + 1) }),
          h("span", {
            className: "idx-meta",
            children: [
              h("span", { text: collabName(look) }),
              h("span", { text: `${look.season} · ${look.products.length} pcs` }),
            ],
          }),
        ],
      });
      card.addEventListener(
        "click",
        () => {
          panels.close(false);
          void host.go(index);
        },
        { signal: host.signal },
      );
      return card;
    });
    q(el, "index-grid").replaceChildren(...this.cards);
    panels.register(this);
  }

  /** Opens the index. */
  show(): void {
    this.panels.open(this);
  }

  initialFocus(): HTMLElement {
    return this.cards[this.host.currentIndex()] ?? this.closeButton;
  }

  onOpen(): void {
    const current = this.host.currentIndex();
    this.cards.forEach((card, i) => {
      card.classList.toggle("is-active", i === current);
      if (i === current) card.setAttribute("aria-current", "true");
      else card.removeAttribute("aria-current");
      const img = card.querySelector("img");
      const meta = card.querySelectorAll(".idx-num, .idx-meta");
      const delay = CARD_REVEAL.delay + i * CARD_REVEAL.stagger;
      if (img) {
        this.host.motion.animate(img, [{ translate: "0 30%" }, { translate: "0 0" }], {
          duration: CARD_REVEAL.duration,
          delay,
          easing: OUT,
          fill: "backwards",
        });
      }
      meta.forEach((node) =>
        this.host.motion.animate(node, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], {
          duration: 800,
          delay: delay + 300,
          easing: OUT,
          fill: "backwards",
        }),
      );
    });
  }
}
