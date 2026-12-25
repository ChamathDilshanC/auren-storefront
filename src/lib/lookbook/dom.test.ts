/**
 * @file dom.test.ts
 * @description Tests the lookbook DOM helpers: the element builder, the required-hook query
 * and the reduced-motion aware animation wrapper.
 * @author ChamathDilshanC
 * @created 2026-12-25
 * @lastModified 2026-12-25
 * @module storefront/lookbook
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Motion, h, q } from "./dom";

/** A controllable stand-in for the `prefers-reduced-motion` media query (jsdom has none). */
function stubReducedMotion(initial: boolean) {
  const query = new EventTarget() as EventTarget & { matches: boolean; media: string };
  query.matches = initial;
  query.media = "(prefers-reduced-motion: reduce)";
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    change(matches: boolean) {
      query.matches = matches;
      query.dispatchEvent(Object.assign(new Event("change"), { matches }));
    },
  };
}

describe("h", () => {
  it("builds an element with class, text, attributes and children", () => {
    const node = h("button", {
      className: "chip",
      text: "M",
      attrs: { type: "button", "data-size": "M", disabled: true, hidden: false, title: undefined },
      children: [h("span", { text: "!" }), null, false],
    });
    expect(node.className).toBe("chip");
    expect(node.getAttribute("type")).toBe("button");
    expect(node.getAttribute("disabled")).toBe("");
    expect(node.hasAttribute("hidden")).toBe(false);
    expect(node.hasAttribute("title")).toBe(false);
    expect(node.textContent).toBe("M!");
  });
});

describe("q", () => {
  it("returns the element carrying the data-el hook", () => {
    const root = h("div", { children: [h("p", { attrs: { "data-el": "counter" } })] });
    expect(q(root, "counter").tagName).toBe("P");
  });

  it("throws when the shell does not render the hook", () => {
    expect(() => q(h("div"), "counter")).toThrow('[data-el="counter"]');
  });
});

describe("Motion", () => {
  const animate = vi.fn();

  beforeEach(() => {
    animate.mockReset();
    Element.prototype.animate = animate as unknown as Element["animate"];
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("passes timings through when motion is allowed", () => {
    stubReducedMotion(false);
    const motion = new Motion(new AbortController().signal);
    const node = h("div");
    motion.animate(node, [{ transform: "none" }], { duration: 1150, delay: 80 });
    expect(animate).toHaveBeenCalledWith([{ transform: "none" }], { duration: 1150, delay: 80 });
    expect(motion.ms(380)).toBe(380);
    expect(motion.reduced).toBe(false);
  });

  it("collapses durations, delays and repeats for reduced motion", () => {
    stubReducedMotion(true);
    const motion = new Motion(new AbortController().signal);
    motion.animate(h("div"), [{ transform: "none" }], { duration: 1150, delay: 80, iterations: Infinity });
    expect(animate).toHaveBeenCalledWith([{ transform: "none" }], { duration: 0, delay: 0, iterations: 1 });
    expect(motion.ms(380)).toBe(0);
  });

  it("follows preference changes until the engine aborts its listeners", () => {
    const media = stubReducedMotion(false);
    const controller = new AbortController();
    const motion = new Motion(controller.signal);

    media.change(true);
    expect(motion.reduced).toBe(true);

    controller.abort();
    media.change(false);
    expect(motion.reduced).toBe(true);
  });
});
