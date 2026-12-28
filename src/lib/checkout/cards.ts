/**
 * @file cards.ts
 * @description Test-mode card rules for the demo checkout: brand detection, input formatting,
 * the Luhn check, expiry and security-code validation, and the allowlist of published test
 * card numbers. Only allowlisted test numbers are accepted, and card data never leaves the
 * browser: nothing here sends, stores or logs it.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

/** Card networks the form recognises. */
export type CardBrand = "visa" | "mastercard" | "amex" | "unknown";

/** A published test card number (payment-processor sandbox numbers, never real cards). */
export interface TestCard {
  number: string;
  brand: CardBrand;
  label: string;
}

/** The only card numbers the demo checkout accepts. */
export const TEST_CARDS: readonly TestCard[] = [
  { number: "4242424242424242", brand: "visa", label: "Visa" },
  { number: "4000056655665556", brand: "visa", label: "Visa debit" },
  { number: "5555555555554444", brand: "mastercard", label: "Mastercard" },
  { number: "2223003122003222", brand: "mastercard", label: "Mastercard (2-series)" },
  { number: "378282246310005", brand: "amex", label: "American Express" },
];

/** The test card suggested in the form's hint and used by "Use a test card". */
export const PRIMARY_TEST_CARD = TEST_CARDS[0];

/** Card fields as typed. */
export interface CardInput {
  name: string;
  number: string;
  expiry: string;
  cvc: string;
}

/** Per-field error messages; a missing key means the field is valid. */
export type CardErrors = Partial<Record<keyof CardInput, string>>;

/**
 * Keeps only the digits of a value.
 * @param value - Typed text.
 * @returns The digits.
 */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

/**
 * Detects the card network from the leading digits.
 * @param digits - Card number digits.
 * @returns The brand, or `unknown`.
 */
export function detectBrand(digits: string): CardBrand {
  if (/^4/.test(digits)) return "visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "mastercard";
  if (/^3[47]/.test(digits)) return "amex";
  return "unknown";
}

/**
 * Longest number a brand uses.
 * @param brand - Card brand.
 * @returns 15 for American Express, otherwise 16.
 */
export function maxCardDigits(brand: CardBrand): number {
  return brand === "amex" ? 15 : 16;
}

/**
 * Formats a card number while typing: 4-6-5 groups for American Express, 4-4-4-4 otherwise.
 * @param value - Typed text.
 * @returns The grouped number, cut to the brand's length.
 * @example
 * formatCardNumber("4242424242424242"); // "4242 4242 4242 4242"
 */
export function formatCardNumber(value: string): string {
  const brand = detectBrand(digitsOnly(value));
  const digits = digitsOnly(value).slice(0, maxCardDigits(brand));
  const groups = brand === "amex" ? [4, 6, 5] : [4, 4, 4, 4];
  const parts: string[] = [];
  let index = 0;
  for (const size of groups) {
    if (index >= digits.length) break;
    parts.push(digits.slice(index, index + size));
    index += size;
  }
  return parts.join(" ");
}

/**
 * Runs the Luhn checksum.
 * @param digits - Card number digits.
 * @returns Whether the checksum holds.
 */
export function passesLuhn(digits: string): boolean {
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/**
 * Whether a number is one of the accepted test cards.
 * @param digits - Card number digits.
 * @returns True only for allowlisted test numbers.
 */
export function isTestCard(digits: string): boolean {
  return TEST_CARDS.some((card) => card.number === digits);
}

/**
 * Formats an expiry while typing as `MM / YY`.
 * @param value - Typed text.
 * @returns The formatted expiry.
 */
export function formatExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)} / ${digits.slice(2)}` : digits;
}

/**
 * Parses an `MM / YY` expiry.
 * @param value - Formatted or raw expiry.
 * @returns Month (1–12) and four-digit year, or null when malformed.
 */
export function parseExpiry(value: string): { month: number; year: number } | null {
  const digits = digitsOnly(value);
  if (digits.length !== 4) return null;
  const month = Number(digits.slice(0, 2));
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(digits.slice(2)) };
}

/**
 * Whether a card is still valid: cards expire at the end of their expiry month.
 * @param expiry - Parsed expiry.
 * @param now - The current time.
 * @returns True while the expiry month has not ended.
 */
export function isExpiryCurrent(expiry: { month: number; year: number }, now: Date): boolean {
  return expiry.year * 12 + expiry.month >= now.getFullYear() * 12 + now.getMonth() + 1;
}

/**
 * An expiry that is valid for the coming year, used to fill the test card.
 * @param now - The current time.
 * @returns For example `12 / 27`.
 */
export function sampleExpiry(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const year = String((now.getFullYear() + 1) % 100).padStart(2, "0");
  return `${month} / ${year}`;
}

/**
 * Validates the card form.
 * @param card - The typed card fields.
 * @param now - The current time (expiry check).
 * @returns Messages for the invalid fields; empty when the card can be used.
 */
export function validateCard(card: CardInput, now: Date): CardErrors {
  const errors: CardErrors = {};
  const name = card.name.trim();
  if (name.length < 2 || name.length > 60) errors.name = "Enter the name on the card";

  const digits = digitsOnly(card.number);
  const brand = detectBrand(digits);
  if (!digits) errors.number = "Enter a card number";
  else if (!passesLuhn(digits)) errors.number = "Enter a valid card number";
  else if (!isTestCard(digits)) errors.number = "Test mode: only test cards are accepted";

  const expiry = parseExpiry(card.expiry);
  if (!expiry) errors.expiry = "Use MM / YY";
  else if (!isExpiryCurrent(expiry, now)) errors.expiry = "This card has expired";

  const cvcLength = brand === "amex" ? 4 : 3;
  if (!new RegExp(`^\\d{${cvcLength}}$`).test(card.cvc)) {
    errors.cvc = `Enter the ${cvcLength}-digit security code`;
  }
  return errors;
}

/**
 * The last four digits, for "•••• 4242" labels.
 * @param number - Card number in any format.
 * @returns The last four digits.
 */
export function lastFour(number: string): string {
  return digitsOnly(number).slice(-4);
}
