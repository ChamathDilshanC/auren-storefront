// @vitest-environment node
/**
 * @file revalidate.test.ts
 * @description Tests on-demand catalog refresh: the bearer-secret check, and the
 * `POST /api/revalidate` handler's 404 (off), 401 (wrong secret) and 200 (tag expired at once).
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import { revalidateTag } from "next/cache";

import { POST } from "@/app/api/revalidate/route";

import { CATALOG_TAG, isAuthorised } from "./revalidate";

const SECRET = "s".repeat(40);

function request(authorization?: string): Request {
  return new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

describe("isAuthorised", () => {
  it("accepts only the exact bearer secret", () => {
    expect(isAuthorised(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isAuthorised(`Bearer ${SECRET}x`, SECRET)).toBe(false);
    expect(isAuthorised(SECRET, SECRET)).toBe(false);
    expect(isAuthorised(`bearer ${SECRET}`, SECRET)).toBe(false);
    expect(isAuthorised(null, SECRET)).toBe(false);
  });

  it("is off without a usable secret", () => {
    expect(isAuthorised("Bearer ", "")).toBe(false);
    expect(isAuthorised("Bearer short", "short")).toBe(false);
    expect(isAuthorised(`Bearer ${SECRET}`, undefined)).toBe(false);
  });
});

describe("POST /api/revalidate", () => {
  beforeEach(() => vi.mocked(revalidateTag).mockClear());
  afterEach(() => vi.unstubAllEnvs());

  it("does not exist when no secret is configured", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    const response = await POST(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("rejects a wrong or missing secret", async () => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    expect((await POST(request("Bearer wrong"))).status).toBe(401);
    expect((await POST(request())).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("expires the catalog at once for the right secret", async () => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    const response = await POST(request(`Bearer ${SECRET}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ revalidated: true });
    expect(revalidateTag).toHaveBeenCalledWith(CATALOG_TAG, { expire: 0 });
  });
});
