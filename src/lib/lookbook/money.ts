/**
 * @file money.ts
 * @description Currency conversion and formatting for USD-denominated catalog prices.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

import type { Currency } from "@/lib/catalog/types";

/** The currency every stored price is denominated in. */
export const BASE_CURRENCY: Pick<Currency, "code" | "symbol" | "rate" | "decimals"> = {
  code: "USD",
  symbol: "$",
  rate: 1,
  decimals: 2,
};

/**
 * Converts a USD amount into another currency.
 * @param usd - Amount in US dollars.
 * @param currency - Target currency (its `rate` is units per USD).
 * @returns The converted amount (unrounded).
 */
export function convertUsd(usd: number, currency: Pick<Currency, "rate">): number {
  return usd * currency.rate;
}

/** A symbol that ends in a letter ("Rs", "kr") needs a space before the digits. */
const LETTER_END = /\p{L}$/u;

/**
 * Formats an amount with the currency symbol, en-US grouping and the currency's decimals.
 * Symbols ending in a letter are followed by a non-breaking space so they never touch the
 * digits or wrap away from them.
 * @param amount - Amount already expressed in the target currency.
 * @param currency - Symbol and number of decimals to use.
 * @returns For example `$1,240.00`, `¥187,240` or `Rs 412,880.00`.
 */
export function formatMoney(amount: number, currency: Pick<Currency, "symbol" | "decimals">): string {
  const digits = currency.decimals;
  const separator = LETTER_END.test(currency.symbol) ? "\u00a0" : "";
  return `${currency.symbol}${separator}${amount.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

/**
 * Formats a USD amount in a display currency.
 * @param usd - Amount in US dollars.
 * @param currency - Display currency.
 * @returns The formatted, converted price.
 */
export function formatUsdIn(usd: number, currency: Pick<Currency, "symbol" | "decimals" | "rate">): string {
  return formatMoney(convertUsd(usd, currency), currency);
}

/**
 * Ease-out quart, used when prices count between currencies.
 * @param t - Progress from 0 to 1.
 * @returns Eased progress.
 */
export function easeOutQuart(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 4;
}

/**
 * Picks the currency to show: the shopper's stored preference when it is still active, else
 * the store's default currency, else USD, else the first currency.
 * @param currencies - Active currencies in display order.
 * @param preferred - Stored currency code, if any.
 * @param fallbackCode - The store's default currency (`settings.default_currency`).
 * @returns The matching currency, or the base currency when the list is empty.
 */
export function resolveCurrency(
  currencies: Currency[],
  preferred: string | null,
  fallbackCode: string = BASE_CURRENCY.code,
): Currency {
  const byCode = (code: string | null) => currencies.find((currency) => currency.code === code);
  return byCode(preferred) ?? byCode(fallbackCode) ?? byCode(BASE_CURRENCY.code) ?? currencies[0] ?? {
    ...BASE_CURRENCY,
    sort_order: 0,
    is_active: true,
  };
}
