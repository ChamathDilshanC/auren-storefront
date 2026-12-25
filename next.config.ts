/**
 * @file next.config.ts
 * @description Next.js configuration: Cache Components (the catalog is a `'use cache'`
 * function), partial prefetching, and the Tailwind v4 Turbopack CSS loader.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-25
 * @module storefront
 */

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
