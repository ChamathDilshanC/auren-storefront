/**
 * @file security-headers.test.ts
 * @description Unit tests for the storefront's response security headers and CSP.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/security
 */

import { describe, expect, it } from "vitest";

import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const asMap = (production: boolean) =>
  new Map(securityHeaders({ production }).map(({ key, value }) => [key, value]));

describe("securityHeaders", () => {
  it("always sends the baseline hardening headers", () => {
    for (const production of [true, false]) {
      const headers = asMap(production);
      expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
      expect(headers.get("Permissions-Policy")).toContain("camera=()");
      expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    }
  });

  it("adds the CSP and framing protection only in production", () => {
    expect(asMap(true).get("X-Frame-Options")).toBe("DENY");
    expect(asMap(true).get("Content-Security-Policy")).toBe(contentSecurityPolicy());
    expect(asMap(false).has("X-Frame-Options")).toBe(false);
    expect(asMap(false).has("Content-Security-Policy")).toBe(false);
  });
});

describe("contentSecurityPolicy", () => {
  const directives = new Map(
    contentSecurityPolicy()
      .split("; ")
      .map((directive) => {
        const [name, ...values] = directive.split(" ");
        return [name, values.join(" ")];
      }),
  );

  it("lets the browser connect to this origin only", () => {
    expect(directives.get("connect-src")).toBe("'self'");
  });

  it("blocks framing, plugins, base-tag hijacking and foreign form targets", () => {
    expect(directives.get("frame-ancestors")).toBe("'none'");
    expect(directives.get("object-src")).toBe("'none'");
    expect(directives.get("base-uri")).toBe("'self'");
    expect(directives.get("form-action")).toBe("'self'");
  });

  it("never allows eval", () => {
    expect(contentSecurityPolicy()).not.toContain("unsafe-eval");
  });

  it("allows HTTPS look images but not plain-HTTP ones", () => {
    expect(directives.get("img-src")).toBe("'self' data: blob: https:");
  });
});
