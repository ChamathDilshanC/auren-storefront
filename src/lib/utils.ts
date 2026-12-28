/**
 * @file utils.ts
 * @description Class-name helper for Tailwind components: joins conditional classes (clsx) and
 * resolves conflicting Tailwind utilities so the last one wins (tailwind-merge).
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/lib
 */

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Builds a class string.
 * @param inputs - Class names, arrays or `{ class: condition }` objects.
 * @returns The merged class string.
 * @example
 * cn("px-4 text-ink", isActive && "bg-ink text-white", "px-6"); // "text-ink bg-ink text-white px-6"
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
