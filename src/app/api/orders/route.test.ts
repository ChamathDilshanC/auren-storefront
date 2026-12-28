// @vitest-environment node
/**
 * @file route.test.ts
 * @description Tests `POST /api/orders`: what is forwarded to the API, what each answer becomes,
 * when the cached catalog is expired, and that personal data is never logged.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import { revalidateTag } from "next/cache";

import { CATALOG_TAG } from "@/lib/catalog/revalidate";

import { POST } from "./route";

const ORDER = {
  idempotency_key: "5b0c7a2e-6f0e-4a53-9f0e-3c5f4e1b2a10",
  customer_name: "Test Shopper",
  email: "shopper@example.com",
  lines: [{ product_id: "p", size: "42", quantity: 1 }],
};
const fetchMock = vi.fn<typeof fetch>();
const place = (body: unknown = ORDER) =>
  POST(
    new Request("http://localhost/api/orders", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValue(Response.json(body, { status }));

beforeEach(() => {
  vi.stubEnv("API_URL", "http://api.test");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  vi.mocked(revalidateTag).mockClear();
});

describe("POST /api/orders", () => {
  it("forwards the order without card data, returns the number and expires the catalog", async () => {
    answer(201, { number: "AUR-7KQ2-9F3D", created_at: "2026-12-28T12:00:00Z", total_usd: 560, status: "new" });
    const response = await place({ ...ORDER, card: { number: "4242424242424242" } });

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ number: "AUR-7KQ2-9F3D", created_at: "2026-12-28T12:00:00Z" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://api.test/v1/orders");
    expect(JSON.parse(String(init?.body))).toEqual({ ...ORDER, address: null });
    expect(revalidateTag).toHaveBeenCalledWith(CATALOG_TAG, { expire: 0 });
  });

  it("passes a refusal on with its reason and expires the outdated catalog", async () => {
    answer(409, { error: { details: { reason: "insufficient_stock", product_id: "p", size: "42", available: 0 } } });
    const response = await place();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: { reason: "insufficient_stock", product_id: "p", size: "42", available: 0 },
    });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });

  it("answers invalid for a body that is not an order, without calling the API", async () => {
    for (const body of ["{not json", "[]", JSON.stringify({ ...ORDER, note: "x".repeat(30_000) })]) {
      const response = await place(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: { reason: "invalid" } });
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("answers invalid when the API rejects the details", async () => {
    answer(422, { error: { code: "validation_error" } });
    const response = await place();
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: { reason: "invalid" } });
  });

  it("never claims an outcome it does not know, and logs nothing about the shopper", async () => {
    fetchMock.mockRejectedValue(new DOMException("timed out after shopper@example.com", "TimeoutError"));
    expect((await place()).status).toBe(502);
    answer(500, { error: { code: "internal_error" } });
    const response = await place();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: { reason: "unconfirmed" } });
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("shopper@example.com");
  });

  it("is unavailable without an API", async () => {
    vi.stubEnv("API_URL", "");
    const response = await place();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: { reason: "unavailable" } });
  });
});
