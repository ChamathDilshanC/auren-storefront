/**
 * @file validation.ts
 * @description Validation of the checkout form: contact and delivery-address fields, plus the
 * card fields when paying by card. Messages are short, specific and shown under each field, once
 * the shopper has left it or tried to order.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module storefront/checkout
 */

import { type CardErrors, type CardInput, validateCard } from "./cards";
import type { Fulfilment } from "./order";
import type { PaymentId } from "./payment-methods";

/** Who the order is for (always required). */
export interface ContactInput {
  fullName: string;
  email: string;
  phone: string;
}

/** Where a delivery goes (required for delivery only). */
export interface AddressInput {
  line1: string;
  line2: string;
  city: string;
  postalCode: string;
  country: string;
}

/** Per-field error messages; a missing key means the field is valid. */
export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/** Countries the demo store offers in the address form, Sri Lanka first. */
export const COUNTRIES: readonly string[] = [
  "Sri Lanka",
  "Australia",
  "Canada",
  "France",
  "Germany",
  "India",
  "Japan",
  "Maldives",
  "Singapore",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?\d{7,15}$/;
const POSTAL_CODE = /^[A-Za-z0-9][A-Za-z0-9 -]{1,8}[A-Za-z0-9]$/;

/**
 * Strips the formatting people type in phone numbers (spaces, dashes, brackets).
 * @param phone - The typed number.
 * @returns The bare number, for example "+94771234567".
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "");
}

const within = (value: string, min: number, max: number) => {
  const length = value.trim().length;
  return length >= min && length <= max;
};

/**
 * Validates the contact fields.
 * @param contact - Typed values.
 * @returns Messages for the invalid fields.
 */
export function validateContact(contact: ContactInput): FieldErrors<ContactInput> {
  const errors: FieldErrors<ContactInput> = {};
  if (!within(contact.fullName, 2, 60)) errors.fullName = "Enter your full name";
  if (!EMAIL.test(contact.email.trim()) || contact.email.trim().length > 254) {
    errors.email = "Enter a valid email address";
  }
  if (!PHONE.test(normalizePhone(contact.phone))) errors.phone = "Enter a phone number with 7–15 digits";
  return errors;
}

/**
 * Validates the delivery address.
 * @param address - Typed values.
 * @returns Messages for the invalid fields.
 */
export function validateAddress(address: AddressInput): FieldErrors<AddressInput> {
  const errors: FieldErrors<AddressInput> = {};
  if (!within(address.line1, 3, 100)) errors.line1 = "Enter the street address";
  if (address.line2.trim().length > 100) errors.line2 = "Keep this under 100 characters";
  if (!within(address.city, 2, 60)) errors.city = "Enter the city";
  if (!POSTAL_CODE.test(address.postalCode.trim())) errors.postalCode = "Enter the postal code";
  if (!COUNTRIES.includes(address.country)) errors.country = "Choose a country";
  return errors;
}

/**
 * Whether an error object has any message.
 * @param errors - Field errors.
 * @returns True when at least one field is invalid.
 */
export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}

/** Everything the checkout form holds. */
export interface CheckoutForm {
  fulfilment: Fulfilment;
  payment: PaymentId;
  contact: ContactInput;
  address: AddressInput;
  card: CardInput;
}

/** Errors of the whole form, by group. */
export interface CheckoutErrors {
  contact: FieldErrors<ContactInput>;
  address: FieldErrors<AddressInput>;
  card: CardErrors;
}

/**
 * Validates the checkout: contact always, the address only for delivery, the card only when
 * paying by card.
 * @param form - Current form values.
 * @param now - The current time (card expiry).
 * @returns Errors by group (empty groups when valid).
 */
export function validateCheckout(form: CheckoutForm, now: Date): CheckoutErrors {
  return {
    contact: validateContact(form.contact),
    address: form.fulfilment === "delivery" ? validateAddress(form.address) : {},
    card: form.payment === "card" ? validateCard(form.card, now) : {},
  };
}

/** Field order on the page, used to focus the first invalid field. */
const FIELD_ORDER: readonly (readonly [keyof CheckoutErrors, string])[] = [
  ["contact", "email"],
  ["contact", "fullName"],
  ["contact", "phone"],
  ["address", "line1"],
  ["address", "line2"],
  ["address", "city"],
  ["address", "postalCode"],
  ["address", "country"],
  ["card", "number"],
  ["card", "expiry"],
  ["card", "cvc"],
  ["card", "name"],
];

/**
 * The element id of a checkout field (`contact-email`, `card-number`, …).
 * @param group - Field group.
 * @param field - Field key.
 * @returns The id used by the form.
 */
export function fieldId(group: keyof CheckoutErrors, field: string): string {
  return `${group}-${field}`;
}

/**
 * Finds the first invalid field in page order.
 * @param errors - Checkout errors.
 * @returns Its element id, or null when the form is valid.
 */
export function firstInvalidField(errors: CheckoutErrors): string | null {
  for (const [group, field] of FIELD_ORDER) {
    if ((errors[group] as Record<string, string | undefined>)[field]) return fieldId(group, field);
  }
  return null;
}

/**
 * Keeps the errors of the fields the shopper has finished with, so nobody is told off for a
 * field they have not reached yet.
 * @param errors - Checkout errors.
 * @param finished - Element ids of the fields that were filled in and left.
 * @returns The errors to show.
 */
export function errorsToShow(errors: CheckoutErrors, finished: ReadonlySet<string>): CheckoutErrors {
  const keep = <T extends object>(group: keyof CheckoutErrors, fields: T): T =>
    Object.fromEntries(Object.entries(fields).filter(([field]) => finished.has(fieldId(group, field)))) as T;
  return {
    contact: keep("contact", errors.contact),
    address: keep("address", errors.address),
    card: keep("card", errors.card),
  };
}
