/**
 * @file validation.test.ts
 * @description Tests contact, address and whole-checkout validation, including the failure
 * messages, which field gets focus first and which errors show before an order is tried.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import {
  type CheckoutForm,
  errorsToShow,
  firstInvalidField,
  hasErrors,
  validateAddress,
  validateCheckout,
  validateContact,
} from "./validation";

const CONTACT = { fullName: "Nimal Perera", email: "nimal@example.com", phone: "+94 77 123 4567" };
const ADDRESS = { line1: "12 Galle Road", line2: "", city: "Colombo", postalCode: "00300", country: "Sri Lanka" };

describe("validateContact", () => {
  it("accepts a complete contact", () => {
    expect(validateContact(CONTACT)).toEqual({});
    expect(validateContact({ ...CONTACT, phone: "(077) 123-4567" })).toEqual({});
  });

  it("rejects blank names, malformed emails and short phone numbers", () => {
    expect(validateContact({ fullName: " ", email: "nimal@", phone: "123" })).toEqual({
      fullName: "Enter your full name",
      email: "Enter a valid email address",
      phone: "Enter a phone number with 7–15 digits",
    });
  });
});

describe("validateAddress", () => {
  it("accepts a complete address", () => {
    expect(validateAddress(ADDRESS)).toEqual({});
    expect(validateAddress({ ...ADDRESS, postalCode: "SW1A 1AA", country: "United Kingdom" })).toEqual({});
  });

  it("rejects missing fields and unknown countries", () => {
    const errors = validateAddress({ line1: "", line2: "x".repeat(101), city: "", postalCode: "!", country: "Atlantis" });
    expect(Object.keys(errors).sort()).toEqual(["city", "country", "line1", "line2", "postalCode"]);
    expect(hasErrors(errors)).toBe(true);
    expect(hasErrors({})).toBe(false);
  });
});

describe("validateCheckout", () => {
  const NOW = new Date(2026, 11, 28);
  const CARD = { name: "Nimal Perera", number: "4242 4242 4242 4242", expiry: "12 / 27", cvc: "123" };
  const FORM: CheckoutForm = { fulfilment: "delivery", payment: "card", contact: CONTACT, address: ADDRESS, card: CARD };
  const EMPTY_ADDRESS = { line1: "", line2: "", city: "", postalCode: "", country: "" };
  const EMPTY_CARD = { name: "", number: "", expiry: "", cvc: "" };

  it("passes a complete delivery order paid by card", () => {
    const errors = validateCheckout(FORM, NOW);
    expect(firstInvalidField(errors)).toBeNull();
  });

  it("skips the address for pickup and the card for cash", () => {
    const errors = validateCheckout(
      { ...FORM, fulfilment: "pickup", payment: "pickup", address: EMPTY_ADDRESS, card: EMPTY_CARD },
      NOW,
    );
    expect(firstInvalidField(errors)).toBeNull();
  });

  it("points at the first invalid field in page order", () => {
    expect(firstInvalidField(validateCheckout({ ...FORM, card: { ...CARD, cvc: "" } }, NOW))).toBe("card-cvc");
    expect(
      firstInvalidField(validateCheckout({ ...FORM, address: { ...ADDRESS, city: "" }, card: EMPTY_CARD }, NOW)),
    ).toBe("address-city");
    // Email is the first field on the page, before the name.
    expect(firstInvalidField(validateCheckout({ ...FORM, contact: { ...CONTACT, fullName: "", email: "x" } }, NOW))).toBe(
      "contact-email",
    );
  });

  it("shows only the errors of fields the shopper has left", () => {
    const errors = validateCheckout({ ...FORM, contact: { ...CONTACT, email: "x", phone: "" }, card: EMPTY_CARD }, NOW);
    expect(errorsToShow(errors, new Set())).toEqual({ contact: {}, address: {}, card: {} });
    expect(errorsToShow(errors, new Set(["contact-email", "contact-fullName"]))).toEqual({
      contact: { email: "Enter a valid email address" },
      address: {},
      card: {},
    });
    expect(Object.keys(errorsToShow(errors, new Set(["card-number"])).card)).toEqual(["number"]);
  });

  it("checks the card number before the name on the card, as the form shows them", () => {
    expect(firstInvalidField(validateCheckout({ ...FORM, card: { ...CARD, name: "", number: "" } }, NOW))).toBe(
      "card-number",
    );
    expect(firstInvalidField(validateCheckout({ ...FORM, card: { ...CARD, name: "" } }, NOW))).toBe("card-name");
  });
});
