/**
 * @file engine.ts
 * @description Orchestrates the lookbook: builds the look layers, runs the clip-path wipe slide
 * transition and every chrome swap, handles drag / wheel / keyboard navigation, parallax,
 * hold-to-zoom, fullscreen focus mode, currencies, the bag, drop countdowns and the intro.
 * Imperative by design (ADR-0003): the choreography is timed to the millisecond and never re-renders React.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import {
  bagLimit,
  defaultSize,
  type DropIndex,
  findLineIssues,
  indexDrops,
  type LineIssue,
  type LineLimit,
  limitMessage,
  type Sale,
  saleLabel,
  saleOf,
} from "@/lib/catalog/availability";
import type { Catalog, Currency, Look, Product } from "@/lib/catalog/types";

import { countUnits } from "./bag";
import { BagDrawer } from "./bag-drawer";
import { BagStore, readStorage, writeStorage } from "./bag-store";
import {
  ADD_LOOK_INTERVAL_MS,
  BAG_ROLL,
  COLLAB_IN_MS,
  COLLAB_OUT_MS,
  COUNT_MS,
  DEFAULT_SIZE,
  DRAG_COMMIT_PX,
  DRAG_FOLLOW,
  DRAG_ROTATE_DEG_PER_PX,
  DRAG_SPRING_MS,
  DRAG_START_PX,
  DRAG_WORDMARK_FACTOR,
  EASE,
  EXIT,
  FLY,
  FIG_IN_BLUR_PX,
  FIG_IN_OFFSET_VW,
  FIG_IN_SCALE,
  FIG_OUT_BLUR_PX,
  FIG_OUT_OFFSET_VW,
  FIG_OUT_SCALE,
  FULLSCREEN_ORIGIN_Y,
  FULLSCREEN_SCALE,
  HOTSPOTS_IN_BEFORE_END_MS,
  INFO_IN,
  INFO_OUT,
  INTRO,
  LENS,
  OUT,
  PARALLAX_FIG,
  PARALLAX_LERP,
  PARALLAX_WORDMARK,
  SLIDE_FIGURE_EXTRA_MS,
  SLIDE_MS,
  STORAGE_KEYS,
  TAG_GEOMETRY,
  TICK_MS,
  WHEEL_LOCK_MS,
  WHEEL_THRESHOLD,
  WORDMARK_FIT,
  WORDMARK_FIT_FULLSCREEN,
  WORDMARK_INTRO_STAGGER,
} from "./constants";
import { Cursor } from "./cursor";
import { cancelAnimations, finished, h, Motion, q } from "./dom";
import { flyToBag, rollMasked } from "./feedback";
import { collabCaps, collabName, lookTotalUsd, pad2, positionsLabel, productName } from "./format";
import type { LookbookHost, ToastTone } from "./host";
import { buildSpot, resetSpots, type Spot, spotsIn, spotsOut, TagController } from "./hotspots";
import { IndexOverlay } from "./index-overlay";
import { computeFigureLayout, type FigureLayout, scaleAroundCentre } from "./layout";
import { Lens } from "./lens";
import { convertUsd, easeOutQuart, formatMoney, resolveCurrency } from "./money";
import { Panels } from "./panels";
import { placeTag } from "./placement";
import { QuickView } from "./quick-view";
import { SearchOverlay } from "./search-overlay";
import { Wordmark } from "./wordmark";

/** Engine switches and the app services the engine reaches through its React shell. */
export interface EngineOptions {
  /** `?rec`: larger cursor for screen recordings, no loader. */
  recording: boolean;
  /** Shows a short notification through the app-wide toaster. */
  notify: (message: string, tone: ToastTone) => void;
  /** Client-side navigation to another route (the checkout). */
  navigate: (href: string) => void;
}

/** One look's layer and the elements the engine animates. */
interface LayerView {
  look: Look;
  layer: HTMLElement;
  fig: HTMLElement;
  figIn: HTMLElement;
  img: HTMLImageElement;
  shadow: HTMLElement;
  spots: Spot[];
  /** Last parallax transform written to `figIn` (avoids redundant style writes). */
  parallax: string;
}

/** A pointer interaction on the stage that may become a drag or a hold-to-zoom. */
interface Gesture {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  mode: "pending" | "drag" | "lens";
  holdTimer: number;
}

type InfoLine = "collab" | "season" | "positions" | "sizes" | "drop" | "total";
const INFO_LINES: InfoLine[] = ["collab", "season", "positions", "sizes", "drop", "total"];
const SHOWN = "inset(0 0 0 0)";
/** Accessible name of the bag button. */
const bagLabel = (count: number) => `Bag, ${count} ${count === 1 ? "item" : "items"}`;
/** The checkout route the bag drawer leads to. */
const CHECKOUT_HREF = "/checkout";
/** How quickly the wordmark returns after a cancelled drag (per-frame lerp factor). */
const DRAG_RETURN_LERP = 0.12;

/** The lookbook engine. Create it after the shell is in the DOM, call `start()`, and `destroy()` on unmount. */
export class LookbookEngine implements LookbookHost {
  readonly motion: Motion;
  private readonly controller = new AbortController();
  private readonly timers = new Set<number>();
  private destroyed = false;
  private started = false;
  private busy = false;
  private index = 0;
  private fullscreen = false;
  private views: LayerView[] = [];
  private activeViews: LayerView[] = [];

  private readonly products = new Map<string, Product>();
  private readonly productLook = new Map<string, number>();
  private readonly drops: DropIndex;
  private readonly tickers = new Set<() => void>();
  private readonly shownAmounts = new WeakMap<HTMLElement, number>();
  private currency: Currency;
  private readonly bag: BagStore;
  private pendingFlights = 0;
  private shownBagCount = 0;

  private readonly wordmark: Wordmark;
  private readonly tags = new TagController();
  private readonly panels: Panels;
  private readonly quickView: QuickView;
  private readonly bagDrawer: BagDrawer;
  private readonly searchOverlay: SearchOverlay;
  private readonly indexOverlay: IndexOverlay;
  private readonly cursor: Cursor;
  private readonly lens: Lens;
  private unsubscribeBag: () => void = () => undefined;

  private readonly pointer = { tx: 0, ty: 0, sx: 0, sy: 0 };
  private wordmarkDrag = 0;
  private wordmarkDragTarget = 0;
  private gesture: Gesture | null = null;
  private wheelLockedUntil = 0;
  private loopFrame = 0;
  private countFrame = 0;
  private layoutFrame = 0;
  private lastWordmarkTransform = "";

  private readonly ui: ReturnType<typeof queryShell>;

  /**
   * @param root - The lookbook root rendered by the React shell.
   * @param catalog - The published catalog (at least one look).
   * @param options - Engine switches.
   */
  constructor(
    readonly root: HTMLElement,
    readonly catalog: Catalog,
    private readonly options: EngineOptions,
  ) {
    this.motion = new Motion(this.signal);
    this.ui = queryShell(root);
    catalog.looks.forEach((look, index) => {
      for (const product of look.products) {
        this.products.set(product.id, product);
        this.productLook.set(product.id, index);
      }
    });
    this.currency = resolveCurrency(
      catalog.currencies,
      readStorage(STORAGE_KEYS.currency),
      catalog.settings.default_currency,
    );
    this.drops = indexDrops(catalog.drops);
    this.bag = new BagStore(this.products);

    this.wordmark = new Wordmark(this.ui.wordmark, this.motion);
    this.panels = new Panels(root, this.ui.scrim, this.signal);
    this.quickView = new QuickView(this, q(root, "qv"), this.panels);
    this.bagDrawer = new BagDrawer(this, q(root, "bag"), this.panels, this.bag, this.products);
    this.searchOverlay = new SearchOverlay(this, q(root, "search"), this.panels);
    this.indexOverlay = new IndexOverlay(this, q(root, "index"), this.panels);
    this.cursor = new Cursor(root, this.signal);
    this.lens = new Lens(root);
    root.classList.toggle("is-rec", options.recording);
  }

  /** Aborted on destroy; every listener is registered with it. */
  get signal(): AbortSignal {
    return this.controller.signal;
  }

  /** Builds the layers, binds input and plays the intro. */
  start(): void {
    this.buildLayers();
    this.wordmark.set(collabCaps(this.catalog.looks[0]));
    this.renderChrome();
    this.layout();
    this.bindEvents();
    this.unsubscribeBag = this.bag.subscribe(() => {
      this.updateBagCount(true);
      this.bagDrawer.refresh();
    });
    this.loopFrame = requestAnimationFrame(this.tick);
    // Only drops count down; without one there is nothing to keep up to date.
    if (this.drops.size > 0) {
      this.onTick(() => !this.busy && this.fillInfoLine("drop"));
      this.tickSecond();
    }
    // Inter Tight changes the wordmark's metrics once it loads; refit when it does.
    void document.fonts?.ready.then(() => !this.destroyed && this.layout());
    void this.intro();
  }

  /** Stops everything and restores the shell so a remount starts clean (Strict Mode, Fast Refresh). */
  destroy(): void {
    this.destroyed = true;
    this.controller.abort();
    for (const timer of this.timers) window.clearTimeout(timer);
    this.timers.clear();
    cancelAnimationFrame(this.loopFrame);
    cancelAnimationFrame(this.countFrame);
    cancelAnimationFrame(this.layoutFrame);
    if (this.gesture) window.clearTimeout(this.gesture.holdTimer);
    this.tickers.clear();
    this.unsubscribeBag();
    this.tags.dispose();
    this.cursor.dispose();
    this.lens.close();
    this.panels.close(false);
    this.setMenu(false);
    cancelAnimations(this.root);
    this.root.querySelectorAll(".flyer").forEach((node) => node.remove());
    this.ui.layers.replaceChildren();
    this.ui.wordmark.replaceChildren();
    this.ui.wordmark.style.transform = "";
    for (const reel of this.ui.reels) reel.style.transform = "";
    this.ui.progress.style.transform = "";
    this.ui.fullscreenLabel.textContent = "Fullscreen";
    this.ui.fullscreenButton.setAttribute("aria-pressed", "false");
    this.ui.loader.classList.remove("is-done");
    this.root.classList.remove("is-fs", "has-panel", "is-dragging", "is-zooming", "is-rec", "is-live");
    this.root.classList.add("is-pre");
  }

  later(callback: () => void, ms: number): void {
    if (this.destroyed) return;
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      if (!this.destroyed) callback();
    }, ms);
    this.timers.add(timer);
  }

  price(usd: number): HTMLSpanElement {
    const span = h("span", { className: "price", attrs: { "data-usd": usd } });
    const amount = convertUsd(usd, this.currency);
    this.shownAmounts.set(span, amount);
    span.textContent = formatMoney(amount, this.currency);
    return span;
  }

  lookOf(product: Product): { look: Look; index: number } {
    const index = this.productLook.get(product.id) ?? 0;
    return { look: this.catalog.looks[index], index };
  }

  currentIndex(): number {
    return this.index;
  }

  openQuickView(product: Product): void {
    this.tags.closeAll();
    this.quickView.show(product);
  }

  toast(message: string, tone: ToastTone = "info"): void {
    if (!this.destroyed) this.options.notify(message, tone);
  }

  checkout(): void {
    this.panels.close(false);
    this.options.navigate(CHECKOUT_HREF);
  }

  saleOf(product: Product): Sale {
    return saleOf(product, this.drops, Date.now());
  }

  bagLimit(product: Product, size: string): LineLimit {
    return bagLimit(this.bag.all, product, size, this.drops, Date.now());
  }

  bagIssues(): Map<string, LineIssue> {
    return findLineIssues(this.bag.all, this.products, this.drops, Date.now());
  }

  onTick(listener: () => void): () => void {
    this.tickers.add(listener);
    return () => this.tickers.delete(listener);
  }

  /** Runs the tick listeners on every whole second, so all countdowns change together. */
  private tickSecond = (): void => {
    for (const listener of this.tickers) listener();
    this.later(this.tickSecond, TICK_MS - (Date.now() % TICK_MS));
  };

  addToBag(product: Product, size: string, source: Element | null): boolean {
    const units = this.bag.all.filter((line) => line.productId === product.id);
    const inBag = units.find((line) => line.size === size)?.qty ?? 0;
    const limit = this.bagLimit(product, size);
    if (inBag >= limit.max) {
      const reason = limitMessage(limit, size, countUnits(units) - inBag);
      this.toast(units.length > 0 ? `${reason}, already in your bag` : reason);
      return false;
    }
    const message = `Added — ${productName(product)}, ${size}`;
    if (!source?.isConnected || this.motion.reduced) {
      this.bag.add(product.id, size);
      this.toast(message, "success");
      return true;
    }
    // The count rolls when the thumbnail lands, so hold this unit back from the label until then.
    this.pendingFlights += 1;
    this.bag.add(product.id, size);
    const { look } = this.lookOf(product);
    void flyToBag(this.motion, this.root, {
      src: look.image_url,
      x: product.hotspot_x,
      y: product.hotspot_y,
      zoom: product.crop_zoom,
      from: source.getBoundingClientRect(),
      to: this.ui.bagWord.getBoundingClientRect(),
    }).then(() => {
      if (this.destroyed) return;
      this.pendingFlights -= 1;
      this.updateBagCount(true);
      this.toast(message, "success");
    });
    return true;
  }

  /**
   * The signature transition: coincident clip-path wipes with the figures travelling inside them,
   * a seam hairline, and every piece of chrome swapping at once.
   * @param target - Look index (wraps around).
   * @param dir - 1 for next, -1 for previous; defaults to the direction of travel.
   * @returns Resolves after the transition and its cleanup.
   */
  async go(target: number, dir?: number): Promise<void> {
    const count = this.views.length;
    if (!this.started || this.busy || count < 2) return;
    const nextIndex = ((target % count) + count) % count;
    if (nextIndex === this.index) return;
    const direction = dir ?? (nextIndex > this.index ? 1 : -1);
    this.busy = true;
    this.tags.closeAll();

    const from = this.views[this.index];
    const to = this.views[nextIndex];
    this.index = nextIndex;
    this.activeViews = [from, to];
    to.layer.classList.add("is-entering");
    from.layer.classList.add("is-leaving");

    const { motion } = this;
    const enterFrom = direction > 0 ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
    const leaveTo = direction > 0 ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)";
    const wipe: KeyframeAnimationOptions = { duration: SLIDE_MS, easing: EASE, fill: "both" };
    const owned = [
      motion.animate(to.layer, [{ clipPath: enterFrom }, { clipPath: SHOWN }], wipe),
      motion.animate(from.layer, [{ clipPath: SHOWN }, { clipPath: leaveTo }], wipe),
      motion.animate(
        to.fig,
        [
          { transform: `translateX(${direction * FIG_IN_OFFSET_VW}vw) scale(${FIG_IN_SCALE})`, filter: `blur(${FIG_IN_BLUR_PX}px)` },
          { transform: "none", filter: "blur(0px)" },
        ],
        { ...wipe, duration: SLIDE_MS + SLIDE_FIGURE_EXTRA_MS },
      ),
    ];
    // A drag may have left the outgoing figure offset; start the exit from where it is.
    const dragged = from.fig.style.transform || "none";
    from.fig.style.transform = "";
    owned.push(
      motion.animate(
        from.fig,
        [
          { transform: dragged, filter: "blur(0px)" },
          {
            transform: `translateX(${-direction * FIG_OUT_OFFSET_VW}vw) scale(${FIG_OUT_SCALE})`,
            filter: `blur(${FIG_OUT_BLUR_PX}px)`,
          },
        ],
        wipe,
      ),
    );

    const { seam, seamLabel } = this.ui;
    seamLabel.textContent = `${pad2(nextIndex + 1)} — ${to.look.collab_primary.toUpperCase()}`;
    seam.classList.add("is-on");
    owned.push(
      motion.animate(seam, [{ left: direction > 0 ? "100%" : "0%" }, { left: direction > 0 ? "0%" : "100%" }], wipe),
    );

    this.wordmark.roll(collabCaps(to.look), direction);
    this.setCounter(nextIndex);
    this.swapInfo(direction);
    void this.swapCollab();
    this.setDots(nextIndex);
    this.ui.live.textContent = `Look ${pad2(nextIndex + 1)} of ${pad2(count)}: ${collabName(to.look)}, ${to.look.season}`;
    spotsOut(this, from.spots);
    this.later(() => spotsIn(this, to.spots), motion.ms(SLIDE_MS - HOTSPOTS_IN_BEFORE_END_MS));

    await this.wait(motion.ms(SLIDE_MS + SLIDE_FIGURE_EXTRA_MS));
    if (this.destroyed) return;
    from.layer.classList.remove("is-current", "is-leaving");
    to.layer.classList.remove("is-entering");
    to.layer.classList.add("is-current");
    for (const animation of owned) animation.cancel();
    cancelAnimations(from.layer);
    resetSpots(from.spots);
    seam.classList.remove("is-on");
    this.activeViews = [to];
    this.busy = false;
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.later(resolve, ms));
  }

  private buildLayers(): void {
    this.views = this.catalog.looks.map((look, index) => {
      const img = h("img", {
        attrs: {
          src: look.image_url,
          alt: `${collabName(look)}, ${look.season} look`,
          draggable: "false",
          decoding: "async",
          fetchpriority: index === 0 ? "high" : undefined,
        },
      });
      const shadow = h("span", { className: "shadow", attrs: { "aria-hidden": "true" } });
      const hit = h("span", { className: "hit", attrs: { "data-cursor": "Hold · Zoom", "aria-hidden": "true" } });
      hit.style.left = `${look.box_x0 * 100}%`;
      hit.style.top = `${look.box_y0 * 100}%`;
      hit.style.width = `${(look.box_x1 - look.box_x0) * 100}%`;
      hit.style.height = `${(look.box_y1 - look.box_y0) * 100}%`;
      shadow.style.left = `${((look.box_x0 + look.box_x1) / 2) * 100}%`;
      shadow.style.top = `${look.box_y1 * 100}%`;
      const spots = look.products.map((product) => buildSpot(this, product, this.tags));
      const figIn = h("div", {
        className: "fig-in",
        children: [shadow, img, hit, h("div", { className: "spots", children: spots.map((spot) => spot.el) })],
      });
      const fig = h("div", { className: "fig", children: [figIn] });
      const layer = h("div", {
        className: index === this.index ? "layer is-current" : "layer",
        attrs: { "data-index": index },
        children: [fig],
      });
      return { look, layer, fig, figIn, img, shadow, spots, parallax: "" };
    });
    this.activeViews = [this.views[this.index]];
    this.ui.layers.replaceChildren(...this.views.map((view) => view.layer), this.ui.seam);
    this.ui.layers.style.setProperty("--fs-scale", String(FULLSCREEN_SCALE));
    this.ui.layers.style.setProperty("--fs-origin-y", `${FULLSCREEN_ORIGIN_Y * 100}%`);
  }

  /** Sizes every figure for the viewport, keeps tags on screen and refits the wordmark. */
  private layout(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = this.fullscreen ? FULLSCREEN_SCALE : 1;
    for (const view of this.views) {
      const { look } = view;
      const box = { x0: look.box_x0, y0: look.box_y0, x1: look.box_x1, y1: look.box_y1 };
      const figure = computeFigureLayout(box, look.image_width / look.image_height, vw, vh);
      Object.assign(view.fig.style, {
        left: `${figure.left}px`,
        top: `${figure.top}px`,
        width: `${figure.width}px`,
        height: `${figure.height}px`,
      });
      const shadowWidth = figure.subjectWidth * 1.25;
      view.shadow.style.width = `${shadowWidth}px`;
      view.shadow.style.height = `${shadowWidth * 0.16}px`;
      this.placeTags(view, figure, vw, scale);
    }
    this.wordmark.fit(vw * (this.fullscreen ? WORDMARK_FIT_FULLSCREEN : WORDMARK_FIT));
  }

  private placeTags(view: LayerView, figure: FigureLayout, vw: number, scale: number): void {
    const geometry = figure.isPhone ? TAG_GEOMETRY.phone : TAG_GEOMETRY.desktop;
    for (const spot of view.spots) {
      // Tags live inside the (possibly scaled) layers, so compare in on-screen pixels.
      const anchorX = scaleAroundCentre(figure.left + spot.product.hotspot_x * figure.width, vw, scale);
      const placement = placeTag({
        anchorX,
        preferred: spot.product.tag_side,
        tagWidth: geometry.width * scale,
        offset: geometry.offset * scale,
        viewportWidth: vw,
        margin: TAG_GEOMETRY.margin,
      });
      spot.el.dataset.side = placement.side;
      spot.el.style.setProperty("--shift", `${placement.shift / scale}px`);
    }
  }

  private scheduleLayout = (): void => {
    if (this.layoutFrame) return;
    this.layoutFrame = requestAnimationFrame(() => {
      this.layoutFrame = 0;
      this.layout();
    });
  };

  private renderChrome(): void {
    const { ui } = this;
    ui.counterTotal.textContent = `/${pad2(this.views.length)}`;
    for (const line of INFO_LINES) this.fillInfoLine(line);
    this.fillCollab();
    this.setDots(this.index);
    ui.currencyCode.textContent = this.currency.code;
    this.markCurrencyOptions();
    this.setMenu(false);
    this.shownBagCount = countUnits(this.bag.all);
    ui.bagCount.textContent = String(this.shownBagCount);
    ui.bagButton.setAttribute("aria-label", bagLabel(this.shownBagCount));
  }

  private fillInfoLine(line: InfoLine): void {
    const look = this.catalog.looks[this.index];
    const node = this.ui.info[line];
    if (line === "collab") node.textContent = collabName(look);
    if (line === "season") node.textContent = `Season: ${look.season}`;
    if (line === "positions") node.textContent = positionsLabel(look.products.length);
    if (line === "sizes") node.textContent = `Size: ${look.size_range}`;
    if (line === "drop") node.textContent = this.dropLine(look);
    if (line === "total") node.replaceChildren("Total: ", this.price(lookTotalUsd(look)));
  }

  /** The look's running or next drop, for example "Winter Drop 01 · Ends in 04:12:33". */
  private dropLine(look: Look): string {
    const now = Date.now();
    for (const product of look.products) {
      const sale = saleOf(product, this.drops, now);
      if (sale.drop && (sale.state === "open" || sale.state === "upcoming")) {
        return `${sale.drop.name} · ${saleLabel(sale, now) ?? "Live now"}`;
      }
    }
    return "";
  }

  private swapInfo(direction: number): void {
    INFO_LINES.forEach((line, i) => {
      void rollMasked(this.motion, this.ui.info[line], () => this.fillInfoLine(line), direction, {
        outMs: INFO_OUT.duration,
        inMs: INFO_IN.duration,
        delay: i * INFO_OUT.stagger,
      });
    });
  }

  private fillCollab(): void {
    const look = this.catalog.looks[this.index];
    this.ui.collabPrimary.textContent = look.collab_primary.toUpperCase();
    this.ui.collabPartner.textContent = look.collab_partner.toUpperCase();
  }

  private async swapCollab(): Promise<void> {
    const target = this.ui.collabInner;
    const leave = this.motion.animate(target, [{ clipPath: SHOWN }, { clipPath: "inset(0 0 100% 0)" }], {
      duration: COLLAB_OUT_MS,
      easing: EXIT,
      fill: "forwards",
    });
    await finished(leave);
    this.fillCollab();
    this.motion.animate(target, [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: SHOWN }], {
      duration: COLLAB_IN_MS,
      easing: OUT,
    });
    leave.cancel();
  }

  private setCounter(index: number): void {
    const digits = pad2(index + 1).slice(-2);
    this.ui.reels.forEach((reel, i) => (reel.style.transform = `translateY(${-Number(digits[i])}em)`));
    this.ui.progress.style.transform = `scaleX(${(index + 1) / this.views.length})`;
  }

  private setDots(index: number): void {
    this.ui.dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === index);
      if (i === index) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }

  private updateBagCount(animated: boolean): void {
    const target = Math.max(0, countUnits(this.bag.all) - this.pendingFlights);
    if (target === this.shownBagCount) return;
    this.shownBagCount = target;
    const { bagCount, bagButton, bagWord } = this.ui;
    bagButton.setAttribute("aria-label", bagLabel(target));
    if (!animated) {
      bagCount.textContent = String(target);
      return;
    }
    void rollMasked(this.motion, bagCount, () => (bagCount.textContent = String(this.shownBagCount)), 1, BAG_ROLL);
    this.motion.animate(bagWord, [{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }], {
      duration: BAG_ROLL.inMs,
      easing: OUT,
    });
  }

  private setCurrency(code: string): void {
    this.setMenu(false);
    if (code === this.currency.code) return;
    this.currency = resolveCurrency(this.catalog.currencies, code, this.catalog.settings.default_currency);
    writeStorage(STORAGE_KEYS.currency, this.currency.code);
    this.markCurrencyOptions();
    const label = this.ui.currencyCode;
    void rollMasked(this.motion, label, () => (label.textContent = this.currency.code), 1, BAG_ROLL);
    this.countPrices();
  }

  private markCurrencyOptions(): void {
    for (const option of this.ui.currencyOptions) {
      option.setAttribute("aria-selected", String(option.dataset.code === this.currency.code));
    }
  }

  /** Counts every price from what it shows now to the active currency (ease-out quart). */
  private countPrices(): void {
    cancelAnimationFrame(this.countFrame);
    const currency = this.currency;
    const items = [...this.root.querySelectorAll<HTMLElement>("[data-usd]")].map((span) => {
      const to = convertUsd(Number(span.dataset.usd), currency);
      return { span, from: this.shownAmounts.get(span) ?? to, to };
    });
    const duration = this.motion.ms(COUNT_MS);
    const start = performance.now();
    const frame = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = easeOutQuart(t);
      for (const item of items) {
        const value = t === 1 ? item.to : item.from + (item.to - item.from) * eased;
        this.shownAmounts.set(item.span, value);
        item.span.textContent = formatMoney(value, currency);
      }
      this.countFrame = t < 1 ? requestAnimationFrame(frame) : 0;
    };
    this.countFrame = requestAnimationFrame(frame);
  }

  private setMenu(open: boolean): void {
    const { currency, currencyButton, currencyMenu } = this.ui;
    currency.classList.toggle("is-open", open);
    currencyButton.setAttribute("aria-expanded", String(open));
    currencyMenu.inert = !open;
  }

  private toggleFullscreen(): void {
    this.fullscreen = !this.fullscreen;
    this.root.classList.toggle("is-fs", this.fullscreen);
    this.ui.fullscreenButton.setAttribute("aria-pressed", String(this.fullscreen));
    const label = this.ui.fullscreenLabel;
    void rollMasked(
      this.motion,
      label,
      () => (label.textContent = this.fullscreen ? "Exit fullscreen" : "Fullscreen"),
      1,
      BAG_ROLL,
    );
    this.tags.closeAll();
    this.layout();
  }

  /**
   * Adds every piece of the look that can be bought. Clothing goes in as the default letter
   * size; a shoe size is never guessed, so the quick view opens for it afterwards.
   */
  private addLook(): void {
    const { index } = this;
    const needsSize: Product[] = [];
    const missing: string[] = [];
    let added = 0;
    for (const { product, tag } of this.views[index].spots) {
      if (this.saleOf(product).state !== "open") {
        missing.push(product.title);
        continue;
      }
      const size = defaultSize(product, DEFAULT_SIZE);
      if (!size) {
        needsSize.push(product);
        continue;
      }
      this.later(() => this.addToBag(product, size, tag), added * ADD_LOOK_INTERVAL_MS);
      added += 1;
    }
    if (missing.length > 0) this.toast(`Not on sale now: ${missing.join(", ")}`);
    if (needsSize.length === 0) return;
    // Wait for the last thumbnail to land: the drawer would cover the bag it flies to.
    const landed = added === 0 ? 0 : this.motion.ms((added - 1) * ADD_LOOK_INTERVAL_MS + FLY.duration);
    this.later(() => {
      if (this.index !== index || this.busy || this.panels.current) return;
      this.toast(`Choose your size: ${needsSize.map((product) => product.title).join(", ")}`);
      this.openQuickView(needsSize[0]);
    }, landed);
  }

  private bindEvents(): void {
    const { ui, signal } = this;
    const on = <K extends keyof HTMLElementEventMap>(
      target: HTMLElement,
      type: K,
      listener: (event: HTMLElementEventMap[K]) => void,
    ) => target.addEventListener(type, listener, { signal });

    on(ui.prev, "click", () => void this.go(this.index - 1, -1));
    on(ui.next, "click", () => void this.go(this.index + 1, 1));
    ui.dots.forEach((dot, i) => on(dot, "click", () => void this.go(i)));
    on(ui.fullscreenButton, "click", () => this.toggleFullscreen());
    on(ui.openIndex, "click", () => this.indexOverlay.show());
    on(ui.openSearch, "click", () => this.searchOverlay.show());
    on(ui.bagButton, "click", () => this.bagDrawer.show());
    on(ui.account, "click", () => this.toast("Accounts are coming soon"));
    on(ui.addLook, "click", () => this.addLook());
    on(ui.currencyButton, "click", () => this.setMenu(!ui.currency.classList.contains("is-open")));
    for (const option of ui.currencyOptions) on(option, "click", () => this.setCurrency(option.dataset.code ?? ""));
    on(ui.stage, "pointerdown", (event) => this.onPointerDown(event));

    window.addEventListener("pointermove", (event) => this.onPointerMove(event), { signal, passive: true });
    window.addEventListener("pointerup", (event) => this.onPointerUp(event), { signal });
    window.addEventListener("pointercancel", (event) => this.onPointerUp(event), { signal });
    window.addEventListener("wheel", (event) => this.onWheel(event), { signal, passive: true });
    window.addEventListener("keydown", (event) => this.onKey(event), { signal });
    window.addEventListener("resize", this.scheduleLayout, { signal });
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (!ui.currency.contains(event.target as Node)) this.setMenu(false);
      },
      { signal },
    );
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !this.started || this.busy || this.panels.current) return;
    const target = event.target as Element;
    if (target.closest(".tag, button, a")) return;
    const gesture: Gesture = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      mode: "pending",
      holdTimer: 0,
    };
    if (target.closest(".hit")) {
      gesture.holdTimer = window.setTimeout(() => this.openLens(gesture), LENS.holdMs);
    }
    this.gesture = gesture;
  }

  private openLens(gesture: Gesture): void {
    if (this.gesture !== gesture || gesture.mode !== "pending") return;
    gesture.mode = "lens";
    this.tags.closeAll();
    capturePointer(this.ui.stage, gesture.id);
    this.root.classList.add("is-zooming");
    this.cursor.override("Zoom");
    this.lens.open(this.views[this.index].img, gesture.x, gesture.y);
  }

  private onPointerMove(event: PointerEvent): void {
    if (event.pointerType === "mouse") {
      this.pointer.tx = event.clientX / window.innerWidth - 0.5;
      this.pointer.ty = event.clientY / window.innerHeight - 0.5;
    }
    const gesture = this.gesture;
    if (!gesture || event.pointerId !== gesture.id) return;
    gesture.x = event.clientX;
    gesture.y = event.clientY;
    if (gesture.mode === "lens") {
      this.lens.move(event.clientX, event.clientY);
      return;
    }
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (gesture.mode === "pending") {
      if (Math.hypot(dx, dy) > LENS.moveTolerancePx) window.clearTimeout(gesture.holdTimer);
      if (Math.abs(dx) <= DRAG_START_PX || Math.abs(dx) < Math.abs(dy)) return;
      gesture.mode = "drag";
      this.tags.closeAll();
      capturePointer(this.ui.stage, gesture.id);
      this.root.classList.add("is-dragging");
    }
    this.views[this.index].fig.style.transform =
      `translateX(${dx * DRAG_FOLLOW}px) rotate(${dx * DRAG_ROTATE_DEG_PER_PX}deg)`;
    this.wordmarkDragTarget = dx * DRAG_WORDMARK_FACTOR;
    this.cursor.override(dx < 0 ? "Next →" : "← Prev");
  }

  private onPointerUp(event: PointerEvent): void {
    const gesture = this.gesture;
    if (!gesture || event.pointerId !== gesture.id) return;
    this.gesture = null;
    window.clearTimeout(gesture.holdTimer);
    if (gesture.mode === "lens") {
      this.lens.close();
      this.cursor.override(null);
      this.root.classList.remove("is-zooming");
      return;
    }
    if (gesture.mode !== "drag") return;
    this.root.classList.remove("is-dragging");
    this.cursor.override(null);
    this.wordmarkDragTarget = 0;
    const dx = event.clientX - gesture.startX;
    if (event.type !== "pointercancel" && Math.abs(dx) > DRAG_COMMIT_PX && this.views.length > 1) {
      void (dx < 0 ? this.go(this.index + 1, 1) : this.go(this.index - 1, -1));
      return;
    }
    const fig = this.views[this.index].fig;
    const dragged = fig.style.transform || "none";
    fig.style.transform = "";
    this.motion.animate(fig, [{ transform: dragged }, { transform: "none" }], { duration: DRAG_SPRING_MS, easing: OUT });
  }

  private onWheel(event: WheelEvent): void {
    if (!this.started || this.panels.current) return;
    if ((event.target as Element | null)?.closest?.(".cur-menu")) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.abs(delta) <= WHEEL_THRESHOLD) return;
    const now = performance.now();
    if (now < this.wheelLockedUntil) return;
    this.wheelLockedUntil = now + WHEEL_LOCK_MS;
    void (delta > 0 ? this.go(this.index + 1, 1) : this.go(this.index - 1, -1));
  }

  private onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      if (this.ui.currency.classList.contains("is-open")) {
        this.setMenu(false);
        this.ui.currencyButton.focus();
      } else if (this.panels.current) this.panels.close();
      else if (this.fullscreen) this.toggleFullscreen();
      return;
    }
    if (this.panels.current) {
      this.panels.trapFocus(event);
      return;
    }
    const target = event.target;
    const typing =
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || (target as HTMLElement | null)?.isContentEditable;
    if (typing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      void this.go(this.index + 1, 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      void this.go(this.index - 1, -1);
    } else if (event.key === "f" || event.key === "F") {
      this.toggleFullscreen();
    }
  }

  /** rAF loop: lerps the pointer for parallax and eases the wordmark back after a drag. */
  private tick = (): void => {
    this.loopFrame = requestAnimationFrame(this.tick);
    const p = this.pointer;
    if (this.motion.reduced) {
      p.sx = 0;
      p.sy = 0;
    } else {
      p.sx += (p.tx - p.sx) * PARALLAX_LERP;
      p.sy += (p.ty - p.sy) * PARALLAX_LERP;
    }
    const dragging = this.gesture?.mode === "drag";
    this.wordmarkDrag += (this.wordmarkDragTarget - this.wordmarkDrag) * (dragging ? 1 : DRAG_RETURN_LERP);

    const figTransform =
      `translate3d(${(p.sx * PARALLAX_FIG.x).toFixed(2)}px, ${(p.sy * PARALLAX_FIG.y).toFixed(2)}px, 0) ` +
      `perspective(${PARALLAX_FIG.perspective}px) rotateY(${(p.sx * PARALLAX_FIG.rotateDeg).toFixed(3)}deg)`;
    for (const view of this.activeViews) {
      if (view.parallax === figTransform) continue;
      view.parallax = figTransform;
      view.figIn.style.transform = figTransform;
    }
    const wx = p.sx * PARALLAX_WORDMARK.x + this.wordmarkDrag;
    const wordmarkTransform = `translate3d(${wx.toFixed(2)}px, ${(p.sy * PARALLAX_WORDMARK.y).toFixed(2)}px, 0)`;
    if (wordmarkTransform !== this.lastWordmarkTransform) {
      this.lastWordmarkTransform = wordmarkTransform;
      this.ui.wordmark.style.transform = wordmarkTransform;
    }
  };

  private async intro(): Promise<void> {
    const { loader, loaderCount } = this.ui;
    if (this.options.recording) {
      loader.classList.add("is-done");
      this.reveal(0);
      return;
    }
    const letters = [...loader.querySelectorAll<HTMLElement>(".loader-ch > i")];
    letters.forEach((letter, i) =>
      this.motion.animate(letter, [{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], {
        duration: INTRO.letterMs,
        delay: i * INTRO.letterStagger,
        easing: OUT,
        fill: "both",
      }),
    );
    await Promise.all([this.runLoaderCount(loaderCount), this.preload()]);
    if (this.destroyed) return;
    const exits = [...letters, loaderCount].map((node, i) =>
      this.motion.animate(node, [{ transform: "translateY(0)" }, { transform: "translateY(-110%)" }], {
        duration: 520,
        delay: i * 30,
        easing: EXIT,
        fill: "forwards",
      }),
    );
    await Promise.all(exits.map(finished));
    if (this.destroyed) return;
    this.layout();
    const wipe = this.motion.animate(loader, [{ clipPath: SHOWN }, { clipPath: "inset(0 0 100% 0)" }], {
      duration: INTRO.wipeMs,
      easing: EASE,
      fill: "forwards",
    });
    this.reveal(this.motion.ms(INTRO.revealAtMs));
    await finished(wipe);
    if (!this.destroyed) loader.classList.add("is-done");
  }

  private runLoaderCount(target: HTMLElement): Promise<void> {
    const duration = this.motion.ms(INTRO.counterMs);
    return new Promise((resolve) => {
      const start = performance.now();
      const frame = (now: number) => {
        if (this.destroyed) return resolve();
        const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
        target.textContent = String(Math.round(t * 100)).padStart(3, "0");
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  /** Waits for all five images and the font, bounded so a slow asset never blocks the page. */
  private preload(): Promise<void> {
    const images = Promise.all(this.views.map((view) => view.img.decode().catch(() => undefined)));
    const fonts = document.fonts ? document.fonts.ready.then(() => undefined) : Promise.resolve();
    const timeout = this.wait(INTRO.preloadTimeoutMs);
    return Promise.race([Promise.all([images, fonts]).then(() => undefined), timeout]);
  }

  /** Brings look 01 and the chrome in. Animations hold their start state during the delay. */
  private reveal(delay: number): void {
    const { motion, ui } = this;
    const view = this.views[this.index];
    this.busy = true;
    motion.animate(
      view.fig,
      [
        { transform: "translateY(14vh) scale(1.08)", clipPath: "inset(100% 0 0 0)" },
        { transform: "none", clipPath: SHOWN },
      ],
      { duration: INTRO.figureMs, delay, easing: OUT, fill: "backwards" },
    );
    this.wordmark.intro(delay, WORDMARK_INTRO_STAGGER);
    ui.navItems.forEach((item, i) =>
      motion.animate(item, [{ transform: "translateY(-120%)" }, { transform: "translateY(0)" }], {
        duration: 900,
        delay: delay + i * INTRO.navStagger,
        easing: OUT,
        fill: "backwards",
      }),
    );
    INFO_LINES.forEach((line, i) =>
      motion.animate(ui.info[line], [{ transform: "translateY(110%)" }, { transform: "translateY(0)" }], {
        duration: INFO_IN.duration,
        delay: delay + 200 + i * INFO_OUT.stagger,
        easing: OUT,
        fill: "backwards",
      }),
    );
    for (const node of ui.clipIns) {
      motion.animate(node, [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: SHOWN }], {
        duration: 900,
        delay: delay + 300,
        easing: OUT,
        fill: "backwards",
      });
    }
    // The reels and the progress line roll in through their CSS transitions.
    this.later(() => this.setCounter(this.index), delay + 150);
    this.later(() => spotsIn(this, view.spots), delay + 900);
    this.later(() => {
      this.started = true;
      this.busy = false;
      // Intro masks stop clipping so focus rings and hover underlines are never cut off.
      this.root.classList.add("is-live");
    }, delay + motion.ms(INTRO.figureMs));
    this.root.classList.remove("is-pre");
  }
}

/**
 * Captures a pointer so a drag or zoom keeps tracking outside the stage. Capture is a nicety:
 * the pointer may already be gone (lifted, cancelled), in which case the browser throws.
 * @param target - Element to capture to.
 * @param pointerId - The pointer.
 */
function capturePointer(target: Element, pointerId: number): void {
  try {
    target.setPointerCapture(pointerId);
  } catch {
    // NotFoundError: the pointer is no longer active; the window listeners still end the gesture.
  }
}

/**
 * Collects the shell elements the engine drives. Fails fast if the shell and the engine drift.
 * @param root - Lookbook root.
 * @returns Typed element references.
 */
function queryShell(root: HTMLElement) {
  const info = Object.fromEntries(
    INFO_LINES.map((line) => [line, q(root, `line-${line}`)]),
  ) as Record<InfoLine, HTMLElement>;
  // The seam rides the wipe edge inside the layers so it scales with them in fullscreen.
  const seamLabel = h("span", { className: "seam-label" });
  return {
    stage: q(root, "stage"),
    wordmark: q(root, "wordmark"),
    layers: q(root, "layers"),
    seam: h("div", { className: "seam", attrs: { "aria-hidden": "true" }, children: [seamLabel] }),
    seamLabel,
    navItems: [...root.querySelectorAll<HTMLElement>(".nav-in")],
    fullscreenButton: q<HTMLButtonElement>(root, "fullscreen"),
    fullscreenLabel: q(root, "fullscreen-label"),
    openIndex: q<HTMLButtonElement>(root, "open-index"),
    openSearch: q<HTMLButtonElement>(root, "open-search"),
    currency: q(root, "currency"),
    currencyButton: q<HTMLButtonElement>(root, "currency-button"),
    currencyCode: q(root, "currency-code"),
    currencyMenu: q(root, "currency-menu"),
    currencyOptions: [...root.querySelectorAll<HTMLButtonElement>("[data-code]")],
    account: q<HTMLButtonElement>(root, "account"),
    bagButton: q<HTMLButtonElement>(root, "bag-button"),
    bagWord: q(root, "bag-word"),
    bagCount: q(root, "bag-count"),
    reels: [q(root, "reel-0"), q(root, "reel-1")],
    counterTotal: q(root, "counter-total"),
    progress: q(root, "progress"),
    prev: q<HTMLButtonElement>(root, "prev"),
    next: q<HTMLButtonElement>(root, "next"),
    info,
    addLook: q<HTMLButtonElement>(root, "add-look"),
    collabInner: q(root, "collab-inner"),
    collabPrimary: q(root, "collab-primary"),
    collabPartner: q(root, "collab-partner"),
    dots: [...root.querySelectorAll<HTMLButtonElement>("[data-dot]")],
    clipIns: [...root.querySelectorAll<HTMLElement>("[data-intro=clip]")],
    scrim: q(root, "scrim"),
    loader: q(root, "loader"),
    loaderCount: q(root, "loader-count"),
    live: q(root, "live"),
  };
}
