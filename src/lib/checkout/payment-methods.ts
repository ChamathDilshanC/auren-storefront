/**
 * @file payment-methods.ts
 * @description The checkout's payment options. Card (test mode), cash on delivery and pay at
 * pickup work; buy-now-pay-later providers and wallets are listed as under development and
 * cannot be selected.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/checkout
 */

import type { Fulfilment } from "./order";

/** Payment methods that can complete a (demo) order. */
export type PaymentId = "card" | "cod" | "pickup";

/** A selectable payment method. */
export interface PaymentOption {
  id: PaymentId;
  label: string;
  description: string;
  /** Fulfilment methods it works with. */
  fulfilment: readonly Fulfilment[];
}

/** A method shown for completeness but not built yet. */
export interface UpcomingMethod {
  id: string;
  label: string;
  kind: string;
}

/** Working payment options, in display order. */
export const PAYMENT_OPTIONS: readonly PaymentOption[] = [
  {
    id: "card",
    label: "Credit or debit card",
    description: "Visa, Mastercard or American Express. Test cards only.",
    fulfilment: ["delivery", "pickup"],
  },
  {
    id: "cod",
    label: "Cash on delivery",
    description: "Pay the courier in cash when your order arrives.",
    fulfilment: ["delivery"],
  },
  {
    id: "pickup",
    label: "Pay at pickup",
    description: "Pay in cash or by card when you collect your order.",
    fulfilment: ["pickup"],
  },
];

/** Providers listed as under development (names only; no logos or integrations). */
export const UPCOMING_METHODS: readonly UpcomingMethod[] = [
  { id: "koko", label: "Koko", kind: "Buy now, pay later" },
  { id: "mintpay", label: "Mintpay", kind: "Buy now, pay later" },
  { id: "payzy", label: "Payzy", kind: "Buy now, pay later" },
  { id: "apple-pay", label: "Apple Pay", kind: "Wallet" },
  { id: "google-pay", label: "Google Pay", kind: "Wallet" },
  { id: "paypal", label: "PayPal", kind: "Wallet" },
];

/**
 * Payment options that work with a fulfilment method.
 * @param fulfilment - Delivery or pickup.
 * @returns The available options, in display order.
 */
export function paymentOptionsFor(fulfilment: Fulfilment): PaymentOption[] {
  return PAYMENT_OPTIONS.filter((option) => option.fulfilment.includes(fulfilment));
}

/**
 * Keeps the chosen payment valid when the fulfilment changes: cash on delivery becomes pay at
 * pickup and back; a card stays a card.
 * @param payment - The current choice.
 * @param fulfilment - The new fulfilment method.
 * @returns A payment option available for that fulfilment.
 */
export function reconcilePayment(payment: PaymentId, fulfilment: Fulfilment): PaymentId {
  if (paymentOptionsFor(fulfilment).some((option) => option.id === payment)) return payment;
  return fulfilment === "pickup" ? "pickup" : "cod";
}
