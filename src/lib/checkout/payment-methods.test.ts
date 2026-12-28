/**
 * @file payment-methods.test.ts
 * @description Tests which payment options each fulfilment method offers and how a choice is
 * kept valid when the fulfilment changes.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import { paymentOptionsFor, reconcilePayment, UPCOMING_METHODS } from "./payment-methods";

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

  it("lists the buy-now-pay-later providers as upcoming", () => {
    expect(UPCOMING_METHODS.map((method) => method.label)).toEqual(
      expect.arrayContaining(["Koko", "Mintpay", "Payzy"]),
    );
  });
});
