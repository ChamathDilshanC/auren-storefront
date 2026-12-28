/**
 * @file notify.ts
 * @description Storefront notification helpers over goey-toast. They need the `AppToaster`
 * mounted by the root layout; call them from client code only.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/lib
 */

import { gooeyToast } from "goey-toast";

/** Visual tone of a notification. */
export type NotifyTone = "success" | "info" | "error";

/** How long a one-line toast stays open, in ms (the design system's 2.2 s hold). */
export const NOTIFY_MS = 2200;
/** A toast with a second line stays longer so it can be read. */
export const NOTIFY_DETAIL_MS = 4000;

/**
 * Shows a short notification.
 * @param title - The message.
 * @param tone - Success (green), info (blue) or error (red).
 * @param description - Optional second line.
 * @returns The toast id.
 */
export function notify(title: string, tone: NotifyTone = "info", description?: string): string | number {
  const options = { description, duration: description ? NOTIFY_DETAIL_MS : NOTIFY_MS };
  if (tone === "success") return gooeyToast.success(title, options);
  if (tone === "error") return gooeyToast.error(title, options);
  return gooeyToast.info(title, options);
}

/**
 * Says that a payment provider is listed but not built yet.
 * @param feature - The provider name, for example "Koko".
 * @returns The toast id.
 */
export function notifyUnderDevelopment(feature: string): string | number {
  return notify(`${feature} is under development`, "info", "Choose another option for now.");
}

/** Titles of a toast that follows an async step. */
export interface ProgressCopy<T> {
  loading: string;
  success: string;
  error: (reason: unknown) => string;
  /** Second line once the step succeeds. */
  successDetail: (result: T) => string;
  /**
   * Second line when it fails. Required: goey-toast never closes a promise toast that has a
   * second line for one outcome but not for the other.
   */
  errorDetail: string;
}

/** The progress toast shown last; a new attempt replaces it. */
let lastProgress: string | undefined;

/**
 * Shows a toast that morphs from loading to success or error as a promise settles. It replaces
 * the previous progress toast, so an old failure never sits beside a new success.
 * @param promise - The step to follow.
 * @param copy - Titles for each phase.
 * @returns The same promise, so callers can await it.
 */
export function notifyProgress<T>(promise: Promise<T>, copy: ProgressCopy<T>): Promise<T> {
  if (lastProgress !== undefined) gooeyToast.dismiss(lastProgress);
  lastProgress = gooeyToast.promise(promise, {
    loading: copy.loading,
    success: copy.success,
    error: copy.error,
    description: { success: copy.successDetail, error: copy.errorDetail },
  });
  return promise;
}
