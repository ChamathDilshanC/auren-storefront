/**
 * @file money.ts
 * @description Currency conversion and formatting for USD-denominated catalog prices.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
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

/**
 * Formats an amount with the currency symbol, en-US grouping and the currency's decimals.
 * @param amount - Amount already expressed in the target currency.
 * @param currency - Symbol and number of decimals to use.
 * @returns For example `$1,240.00` or `¥187,240`.
 */
export function formatMoney(amount: number, currency: Pick<Currency, "symbol" | "decimals">): string {
  const digits = currency.decimals;
  return `${currency.symbol}${amount.toLocaleString("en-US", {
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
 * Picks the active currency for a stored preference, falling back to the first currency (USD).
 * @param currencies - Active currencies in display order.
 * @param preferred - Stored currency code, if any.
 * @returns The matching currency, or the first one, or the base currency.
 */
export function resolveCurrency(currencies: Currency[], preferred: string | null): Currency {
  const match = currencies.find((currency) => currency.code === preferred);
  return match ?? currencies.find((c) => c.code === BASE_CURRENCY.code) ?? currencies[0] ?? {
    ...BASE_CURRENCY,
    sort_order: 0,
    is_active: true,
  };
}
