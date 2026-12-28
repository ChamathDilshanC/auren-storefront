/**
 * @file security-headers.ts
 * @description HTTP security headers for every storefront response, applied from
 * `next.config.ts`. The Content-Security-Policy and framing protection are sent by
 * production builds only, so local development keeps hot reload and iframe previews.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/security
 */

/** One response header, in the shape `next.config.ts` `headers()` expects. */
export interface HeaderEntry {
  key: string;
  value: string;
}

/** Browser features the storefront never uses, switched off for the page and any embeds. */
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), browsing-topics=()";

/**
 * Builds the storefront's Content-Security-Policy.
 *
 * Scripts and styles allow `'unsafe-inline'` because Partial Prerendering serves a static
 * shell whose inline bootstrap scripts cannot carry a per-request nonce (Next.js CSP guide,
 * "Without Nonces"). Look images come from the admin-managed catalog and may sit on any
 * HTTPS host, so `img-src` allows `https:`. The catalog is fetched on the server, so the
 * browser may connect to this origin only.
 *
 * @returns The policy, directives separated by `; `.
 */
export function contentSecurityPolicy(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * Lists the headers to send with every route.
 *
 * @param options.production - Whether this is a production build (`next build`); adds the
 *   Content-Security-Policy and `X-Frame-Options`.
 * @returns Header entries for `next.config.ts`.
 * @example
 * securityHeaders({ production: process.env.NODE_ENV === "production" });
 */
export function securityHeaders({ production }: { production: boolean }): HeaderEntry[] {
  const headers: HeaderEntry[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (production) {
    headers.push(
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: contentSecurityPolicy() },
    );
  }
  return headers;
}
