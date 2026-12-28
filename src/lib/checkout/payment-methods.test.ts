/**
 * @file payment-methods.test.ts
 * @description Tests which payment options each fulfilment method offers, how a choice is
 * kept valid when the fulfilment changes, and the order and captions of upcoming methods.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import { paymentOptionsFor, reconcilePayment, UPCOMING_KIND_LABEL, UPCOMING_METHODS } from "./payment-methods";

describe("payment options", () => {
  it("offers cash on delivery for delivery and pay at pickup for pickup", () => {
    expect(paymentOptionsFor("delivery").map((option) => option.id)).toEqual(["card", "cod"]);
    expect(paymentOptionsFor("pickup").map((option) => option.id)).toEqual(["card", "pickup"]);
  });

  it("swaps cash on delivery and pay at pickup, and keeps a card", () => {
    expect(reconcilePayment("cod", "pickup")).toBe("pickup");
    expect(reconcilePayment("pickup", "delivery")).toBe("cod");
    expect(reconcilePayment("card", "pickup")).toBe("card");
  });

  it("lists the buy-now-pay-later providers first, then the wallets", () => {
    const byKind = (kind: string) =>
      UPCOMING_METHODS.filter((method) => method.kind === kind).map((method) => method.label);
    expect(byKind("bnpl")).toEqual(["Koko", "Mintpay", "Payzy"]);
    expect(byKind("wallet")).toEqual(["Apple Pay", "Google Pay", "PayPal"]);
    expect(UPCOMING_METHODS.map((method) => method.kind)).toEqual([
      "bnpl",
      "bnpl",
      "bnpl",
      "wallet",
      "wallet",
      "wallet",
    ]);
  });

  it("has a caption for every kind of upcoming method", () => {
    expect(UPCOMING_KIND_LABEL).toEqual({ bnpl: "Buy now, pay later", wallet: "Wallet" });
  });
});
