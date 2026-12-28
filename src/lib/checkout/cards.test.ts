/**
 * @file cards.test.ts
 * @description Tests the test-mode card rules: formatting, brand detection, Luhn, the test-card
 * allowlist, expiry and security-code validation.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import { describe, expect, it } from "vitest";

import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isExpiryCurrent,
  isTestCard,
  lastFour,
  parseExpiry,
  passesLuhn,
  PRIMARY_TEST_CARD,
  sampleExpiry,
  TEST_CARDS,
  validateCard,
} from "./cards";

const NOW = new Date(2026, 11, 28); // 28 Dec 2026
const VALID = { name: "Test Shopper", number: "4242 4242 4242 4242", expiry: "12 / 27", cvc: "123" };

describe("formatting", () => {
  it("groups card numbers by brand and cuts them to length", () => {
    expect(formatCardNumber("4242424242424242999")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("378282246310005")).toBe("3782 822463 10005");
    expect(formatCardNumber("42a42")).toBe("4242");
  });

  it("formats expiry as MM / YY", () => {
    expect(formatExpiry("1")).toBe("1");
    expect(formatExpiry("1227")).toBe("12 / 27");
    expect(formatExpiry("12/279")).toBe("12 / 27");
  });

  it("shows the last four digits", () => {
    expect(lastFour("4242 4242 4242 4242")).toBe("4242");
  });
});

describe("card rules", () => {
  it("detects brands from the leading digits", () => {
    expect(detectBrand("4242")).toBe("visa");
    expect(detectBrand("5555")).toBe("mastercard");
    expect(detectBrand("2223")).toBe("mastercard");
    expect(detectBrand("3782")).toBe("amex");
    expect(detectBrand("6011")).toBe("unknown");
  });

  it("checks Luhn and accepts only allowlisted test cards", () => {
    for (const card of TEST_CARDS) {
      expect(passesLuhn(card.number)).toBe(true);
      expect(isTestCard(card.number)).toBe(true);
    }
    expect(passesLuhn("4242424242424241")).toBe(false);
    // Luhn-valid but not a test card: refused.
    expect(passesLuhn("4111111111111111")).toBe(true);
    expect(isTestCard("4111111111111111")).toBe(false);
  });

  it("parses expiry and treats the expiry month as still valid", () => {
    expect(parseExpiry("13 / 27")).toBeNull();
    expect(parseExpiry("1 / 2")).toBeNull();
    expect(parseExpiry("12 / 26")).toEqual({ month: 12, year: 2026 });
    expect(isExpiryCurrent({ month: 12, year: 2026 }, NOW)).toBe(true);
    expect(isExpiryCurrent({ month: 11, year: 2026 }, NOW)).toBe(false);
    expect(parseExpiry(sampleExpiry(NOW))).toEqual({ month: 12, year: 2027 });
  });
});

describe("validateCard", () => {
  it("accepts the primary test card", () => {
    expect(validateCard({ ...VALID, number: PRIMARY_TEST_CARD.number }, NOW)).toEqual({});
  });

  it("reports each invalid field", () => {
    expect(validateCard({ name: " ", number: "", expiry: "1", cvc: "1" }, NOW)).toEqual({
      name: "Enter the name on the card",
      number: "Enter a card number",
      expiry: "Use MM / YY",
      cvc: "Enter the 3-digit security code",
    });
    expect(validateCard({ ...VALID, number: "4242 4242 4242 4241" }, NOW).number).toBe("Enter a valid card number");
    expect(validateCard({ ...VALID, number: "4111 1111 1111 1111" }, NOW).number).toBe(
      "Test mode: only test cards are accepted",
    );
    expect(validateCard({ ...VALID, expiry: "11 / 26" }, NOW).expiry).toBe("This card has expired");
  });

  it("asks American Express for a 4-digit code", () => {
    const amex = { ...VALID, number: "378282246310005" };
    expect(validateCard({ ...amex, cvc: "123" }, NOW).cvc).toBe("Enter the 4-digit security code");
    expect(validateCard({ ...amex, cvc: "1234" }, NOW)).toEqual({});
  });
});
