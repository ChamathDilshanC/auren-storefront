/**
 * @file vitest.config.mts
 * @description Vitest configuration: jsdom for DOM helpers, the `@/` alias from tsconfig.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/tooling
 */

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
  },
});
