/**
 * @file dom.ts
 * @description Small DOM utilities for the lookbook engine: an element builder, a typed query
 * for the `data-el` contract with the React shell, and a reduced-motion aware animation helper.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

/** A child accepted by {@link h}; falsy values are skipped. */
export type Child = Node | string | null | undefined | false;

/** Options for {@link h}. */
export interface ElementOptions {
  className?: string;
  text?: string;
  /** Attributes; `true` sets an empty attribute, `false`/`undefined` omit it. */
  attrs?: Record<string, string | number | boolean | undefined>;
  children?: Child[];
}

/**
 * Creates an element.
 * @param tag - Tag name.
 * @param options - Class, text, attributes and children.
 * @returns The new element.
 * @example
 * h("button", { className: "chip", text: "M", attrs: { type: "button", "data-cursor": "Add M" } });
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: ElementOptions = {},
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? "" : String(value));
  }
  for (const child of options.children ?? []) {
    if (child) node.append(child);
  }
  return node;
}

/**
 * Finds a required element of the shell by its `data-el` hook.
 * @param root - The lookbook root.
 * @param name - The `data-el` value.
 * @returns The element.
 * @throws Error when the shell does not render the hook (a programming error).
 */
export function q<T extends HTMLElement = HTMLElement>(root: ParentNode, name: string): T {
  const found = root.querySelector<T>(`[data-el="${name}"]`);
  if (!found) throw new Error(`Lookbook shell is missing [data-el="${name}"]`);
  return found;
}

/**
 * Resolves when an animation finishes or is cancelled (cancellation is not an error here:
 * a newer interaction superseded the animation).
 * @param animation - The animation to await.
 * @returns A promise that never rejects.
 */
export function finished(animation: Animation): Promise<void> {
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

/** Wraps `element.animate` so every animation collapses to an instant change for reduced motion. */
export class Motion {
  private reducedMotion: boolean;

  /**
   * @param signal - Aborts the media-query listener when the engine is destroyed.
   */
  constructor(signal: AbortSignal) {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reducedMotion = query.matches;
    query.addEventListener("change", (event) => (this.reducedMotion = event.matches), { signal });
  }

  /** Whether the user asked for reduced motion. */
  get reduced(): boolean {
    return this.reducedMotion;
  }

  /**
   * Starts an animation; with reduced motion the duration and delay become zero.
   * @param element - Target element.
   * @param keyframes - WAAPI keyframes.
   * @param options - WAAPI timing; durations in milliseconds.
   * @returns The running animation.
   */
  animate(element: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions): Animation {
    if (!this.reducedMotion) return element.animate(keyframes, options);
    return element.animate(keyframes, { ...options, duration: 0, delay: 0, iterations: 1 });
  }

  /**
   * Scales a delay or duration used by timers.
   * @param value - Milliseconds.
   * @returns `value`, or 0 with reduced motion.
   */
  ms(value: number): number {
    return this.reducedMotion ? 0 : value;
  }
}

/**
 * Cancels every animation on an element and its descendants.
 * @param element - Subtree root.
 */
export function cancelAnimations(element: Element): void {
  for (const animation of element.getAnimations({ subtree: true })) animation.cancel();
}

/**
 * Lists the keyboard-focusable elements inside a container, for focus trapping.
 * @param container - The dialog or panel.
 * @returns Focusable, visible elements in DOM order.
 */
export function focusables(container: HTMLElement): HTMLElement[] {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  return [...container.querySelectorAll<HTMLElement>(selector)].filter(
    (node) => !node.closest("[inert]") && node.getClientRects().length > 0,
  );
}
