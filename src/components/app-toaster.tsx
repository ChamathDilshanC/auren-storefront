"use client";

/**
 * @file app-toaster.tsx
 * @description The app-wide toast host (goey-toast, built on Sonner), mounted once in the root
 * layout. Every storefront notification (lookbook and checkout) goes through `src/lib/notify.ts`.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components
 */

import { GooeyToaster } from "goey-toast";

import "goey-toast/styles.css";

/**
 * Distance of the toasts from the bottom edge. By default it clears the lookbook's bottom hint
 * row, which sits at `clamp(26px, 4.2vh, 44px)` (see `.hint` in lookbook.css). A page can raise
 * it with `--toast-offset`: the checkout does on phones, to clear its fixed pay bar (globals.css).
 */
const TOAST_OFFSET = "var(--toast-offset, clamp(60px, 8vh, 80px))";

/**
 * Renders the toast region at the bottom centre. Sounds are off (no surprise audio in a shop),
 * and Escape is left to the lookbook's panels and the checkout instead of dismissing toasts.
 * @returns The toaster.
 */
export function AppToaster() {
  return (
    <GooeyToaster
      position="bottom-center"
      offset={TOAST_OFFSET}
      theme="light"
      sound={false}
      showTimestamp={false}
      closeOnEscape={false}
      visibleToasts={3}
    />
  );
}
