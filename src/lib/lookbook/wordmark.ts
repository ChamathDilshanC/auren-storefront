/**
 * @file wordmark.ts
 * @description The giant background wordmark: per-character masks that roll between looks,
 * fitted to the viewport width after every render.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/lookbook
 */

import { EXIT, OUT, WORDMARK_IN, WORDMARK_OUT, WORDMARK_ROLL_PERCENT } from "./constants";
import { finished, h, type Motion } from "./dom";

const rollFrom = (percent: number) => [{ transform: `translateY(${percent}%)` }, { transform: "translateY(0)" }];
const rollTo = (percent: number) => [{ transform: "translateY(0)" }, { transform: `translateY(${percent}%)` }];

/** Renders and animates the background collaboration wordmark inside a host element. */
export class Wordmark {
  private word: HTMLElement | null = null;
  private maxWidth = 0;

  /**
   * @param host - The (zero-size, centred) element the words are drawn into.
   * @param motion - Shared animation helper.
   */
  constructor(
    private readonly host: HTMLElement,
    private readonly motion: Motion,
  ) {}

  /**
   * Replaces the word without animation.
   * @param text - The collab in capitals.
   */
  set(text: string): void {
    this.word = this.build(text);
    this.host.replaceChildren(this.word);
    this.fitWord(this.word);
  }

  /**
   * Refits the word so its width is at most `maxWidth` pixels.
   * @param maxWidth - 94 % of the viewport width (125 % in fullscreen).
   */
  fit(maxWidth: number): void {
    this.maxWidth = maxWidth;
    for (const word of this.host.children) this.fitWord(word as HTMLElement);
  }

  /**
   * Rolls the old letters out and the new letters in, following the slide direction.
   * @param text - The next word.
   * @param dir - 1 for next (letters travel up), -1 for previous.
   */
  roll(text: string, dir: number): void {
    const old = this.word;
    const next = this.build(text);
    this.host.append(next);
    this.fitWord(next);
    this.word = next;

    if (old) {
      const outs = this.letters(old).map((letter, i) =>
        this.motion.animate(letter, rollTo(-dir * WORDMARK_ROLL_PERCENT), {
          duration: WORDMARK_OUT.duration,
          delay: i * WORDMARK_OUT.stagger,
          easing: EXIT,
          fill: "forwards",
        }),
      );
      void Promise.all(outs.map(finished)).then(() => old.remove());
    }
    this.letters(next).forEach((letter, i) =>
      this.motion.animate(letter, rollFrom(dir * WORDMARK_ROLL_PERCENT), {
        duration: WORDMARK_IN.duration,
        delay: WORDMARK_IN.delay + i * WORDMARK_IN.stagger,
        easing: OUT,
        fill: "backwards",
      }),
    );
  }

  /**
   * Intro: rolls the current letters up into place.
   * @param delay - Start delay in milliseconds.
   * @param stagger - Per-letter stagger.
   */
  intro(delay: number, stagger: number): void {
    if (!this.word) return;
    this.letters(this.word).forEach((letter, i) =>
      this.motion.animate(letter, rollFrom(WORDMARK_ROLL_PERCENT), {
        duration: WORDMARK_IN.duration,
        delay: delay + i * stagger,
        easing: OUT,
        fill: "backwards",
      }),
    );
  }

  private build(text: string): HTMLElement {
    // Each character is its own mask so it can roll independently; "×" is drawn lighter.
    const children = [...text].map((char) =>
      h("span", {
        className: char === "×" ? "wm-ch wm-x" : "wm-ch",
        children: [h("i", { text: char === " " ? "\u00a0" : char })],
      }),
    );
    return h("span", { className: "wm-word", children });
  }

  private letters(word: HTMLElement): HTMLElement[] {
    return [...word.querySelectorAll<HTMLElement>(".wm-ch > i")];
  }

  private fitWord(word: HTMLElement): void {
    if (this.maxWidth <= 0) return;
    // Measure at the stylesheet size, then scale down linearly (every metric is in em).
    word.style.fontSize = "";
    const base = parseFloat(getComputedStyle(word).fontSize);
    const width = word.getBoundingClientRect().width;
    if (width > this.maxWidth && width > 0) word.style.fontSize = `${(base * this.maxWidth) / width}px`;
  }
}
