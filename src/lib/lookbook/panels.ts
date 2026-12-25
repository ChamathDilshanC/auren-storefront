/**
 * @file panels.ts
 * @description Opens and closes the lookbook's modal panels (quick view, bag, search, index)
 * one at a time, with the scrim, focus hand-off, focus trapping and `inert` for hidden panels.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { focusables } from "./dom";

/** A modal panel managed by {@link Panels}. */
export interface Panel {
  readonly el: HTMLElement;
  /** Whether the dimming scrim is shown behind the panel. */
  readonly usesScrim: boolean;
  /** Renders fresh content and starts the opening choreography. */
  onOpen(): void;
  /** Element focused once the panel is open. */
  initialFocus(): HTMLElement | null;
}

/** Coordinates the modal panels. */
export class Panels {
  private active: Panel | null = null;
  private opener: HTMLElement | null = null;

  /**
   * @param root - Lookbook root; receives `has-panel` while a panel is open.
   * @param scrim - The dimming layer; clicking it closes the panel.
   * @param signal - Aborts listeners on teardown.
   */
  constructor(
    private readonly root: HTMLElement,
    private readonly scrim: HTMLElement,
    signal: AbortSignal,
  ) {
    scrim.addEventListener("click", () => this.close(), { signal });
  }

  /**
   * Prepares a panel in its closed state (hidden from assistive technology and focus).
   * @param panel - The panel.
   */
  register(panel: Panel): void {
    panel.el.inert = true;
  }

  /** The open panel, if any. */
  get current(): Panel | null {
    return this.active;
  }

  /**
   * Opens a panel, closing any other first.
   * @param panel - The panel to show.
   */
  open(panel: Panel): void {
    if (this.active && this.active !== panel) this.hide(this.active);
    else if (!this.active) this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.active = panel;
    panel.el.inert = false;
    panel.el.classList.add("is-open");
    this.scrim.classList.toggle("is-on", panel.usesScrim);
    this.root.classList.add("has-panel");
    panel.onOpen();
    requestAnimationFrame(() => panel.initialFocus()?.focus({ preventScroll: true }));
  }

  /**
   * Closes the open panel and returns focus to whatever opened it.
   * @param restoreFocus - Set to false when the caller moves focus itself.
   */
  close(restoreFocus = true): void {
    if (!this.active) return;
    this.hide(this.active);
    this.active = null;
    this.scrim.classList.remove("is-on");
    this.root.classList.remove("has-panel");
    if (restoreFocus && this.opener?.isConnected) this.opener.focus({ preventScroll: true });
    this.opener = null;
  }

  /**
   * Keeps Tab and Shift+Tab inside the open panel.
   * @param event - The keydown event.
   */
  trapFocus(event: KeyboardEvent): void {
    if (!this.active || event.key !== "Tab") return;
    const items = focusables(this.active.el);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const activeElement = document.activeElement;
    const inside = activeElement instanceof Node && this.active.el.contains(activeElement);
    if (event.shiftKey && (activeElement === first || !inside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (activeElement === last || !inside)) {
      event.preventDefault();
      first.focus();
    }
  }

  private hide(panel: Panel): void {
    panel.el.classList.remove("is-open");
    panel.el.inert = true;
  }
}
