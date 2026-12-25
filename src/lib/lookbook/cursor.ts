/**
 * @file cursor.ts
 * @description The custom cursor for fine pointers: a dot that becomes a ring over controls,
 * shrinks while pressed and shows a contextual label pill (`data-cursor`).
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { q } from "./dom";

const INTERACTIVE = "button, a[href], summary, input, label, [role=option]";

/** Drives the custom cursor. Inactive (and hidden by CSS) on coarse pointers. */
export class Cursor {
  private readonly el: HTMLElement;
  private readonly label: HTMLElement;
  private x = -100;
  private y = -100;
  private frame = 0;
  private overrideLabel: string | null = null;
  private hoverLabel: string | null = null;
  readonly enabled: boolean;

  /**
   * @param root - Lookbook root (receives `has-cursor` to hide the native cursor).
   * @param signal - Aborts listeners on teardown.
   */
  constructor(
    private readonly root: HTMLElement,
    signal: AbortSignal,
  ) {
    this.el = q(root, "cursor");
    this.label = q(root, "cursor-label");
    this.enabled = window.matchMedia("(pointer: fine)").matches;
    if (!this.enabled) return;
    root.classList.add("has-cursor");
    const options = { signal, passive: true } as const;
    window.addEventListener("pointermove", (event) => this.onMove(event), options);
    window.addEventListener("pointerdown", () => this.el.classList.add("is-down"), options);
    window.addEventListener("pointerup", () => this.el.classList.remove("is-down"), options);
    document.documentElement.addEventListener("pointerleave", () => this.el.classList.add("is-away"), options);
  }

  /**
   * Forces a label regardless of what is hovered (drag direction, "Zoom").
   * @param label - Text to show, or null to return to hover labels.
   */
  override(label: string | null): void {
    this.overrideLabel = label;
    this.paintLabel();
  }

  /** Stops the render loop and restores the native cursor. */
  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.root.classList.remove("has-cursor");
    this.el.classList.remove("is-down", "is-ring", "is-away", "has-label");
  }

  private onMove(event: PointerEvent): void {
    if (event.pointerType !== "mouse") return;
    this.x = event.clientX;
    this.y = event.clientY;
    this.el.classList.remove("is-away");
    const target = event.target instanceof Element ? event.target : null;
    this.el.classList.toggle("is-ring", Boolean(target?.closest(INTERACTIVE)));
    this.hoverLabel = target?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ?? null;
    this.paintLabel();
    if (!this.frame) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.el.style.transform = `translate3d(${this.x}px, ${this.y}px, 0)`;
      });
    }
  }

  private paintLabel(): void {
    const text = this.overrideLabel ?? this.hoverLabel;
    this.el.classList.toggle("has-label", Boolean(text));
    if (text && this.label.textContent !== text) this.label.textContent = text;
  }
}
