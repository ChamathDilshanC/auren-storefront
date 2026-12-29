"use client";

/**
 * @file OrderSummary.tsx
 * @description The checkout's order summary: line items with crop thumbnails (and a fix for the
 * ones that can no longer be ordered as they are), a currency picker,
 * the coupon field (under development), subtotal / delivery / total, the delivery saving, the
 * exchange-rate note and, from 900 px, the pay action. Sticky beside the form from 900 px; a
 * collapsible panel above it on phones, where the pay action moves to a fixed bar.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import { type ReactNode, useId, useState } from "react";

import { type LineIssue, lineKey } from "@/lib/catalog/availability";
import type { Currency, ExchangeRates } from "@/lib/catalog/types";
import type { Fulfilment, OrderLine, OrderTotals } from "@/lib/checkout/order";
import { collabName, productName } from "@/lib/lookbook/format";
import { FLY } from "@/lib/lookbook/constants";
import { formatUsdIn } from "@/lib/lookbook/money";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

import { Chevron } from "./checkout-fields";
import { TagIcon } from "./checkout-icons";
import { CropThumb } from "./crop-thumb";

/** Props of {@link OrderSummary}. */
export interface OrderSummaryProps {
  lines: OrderLine[];
  /** Lines that cannot be ordered as they are, by line key. */
  issues: ReadonlyMap<string, LineIssue>;
  /** Sets a line to a quantity that can be ordered; 0 removes it. */
  onFixLine: (line: OrderLine, qty: number) => void;
  totals: OrderTotals;
  fulfilment: Fulfilment;
  currency: Currency;
  currencies: Currency[];
  onCurrencyChange: (code: string) => void;
  exchangeRates: ExchangeRates;
  /** False until the bag has been read from storage (server render). */
  ready: boolean;
  /** The pay button and its note, shown at the bottom from 900 px (phones use a fixed bar). */
  action?: ReactNode;
  className?: string;
}

/**
 * Formats a feed date (`YYYY-MM-DD`) as "27 Dec 2026", the same on server and browser.
 * @param isoDate - The date.
 * @returns The readable date.
 */
function readableDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The order summary card.
 * @param props - Lines, totals, currency state and layout class.
 * @returns The summary.
 */
export function OrderSummary({
  lines,
  issues,
  onFixLine,
  totals,
  fulfilment,
  currency,
  currencies,
  onCurrencyChange,
  exchangeRates,
  ready,
  action,
  className,
}: OrderSummaryProps) {
  // Null until the shopper decides: a problem with a line opens the panel by itself.
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? issues.size > 0;
  const [coupon, setCoupon] = useState("");
  const panelId = useId();
  // The list scrolls, so lines that need a decision go to the top of it.
  const issueOf = (line: OrderLine) => issues.get(lineKey({ productId: line.product.id, size: line.size }));
  const sorted = [...lines].sort((a, b) => Number(Boolean(issueOf(b))) - Number(Boolean(issueOf(a))));
  const money = (usd: number) => formatUsdIn(usd, currency);
  const deliveryLabel = fulfilment === "pickup" ? "Store pickup" : "Delivery";

  return (
    <aside
      aria-label="Order summary"
      className={cn("rounded-[3px] bg-paper min-[900px]:sticky min-[900px]:top-24 compact:top-20", className)}
    >
      {/* Phones and tablets: the summary folds away above the form. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setToggled(!open)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left min-[900px]:hidden"
      >
        <span className="flex items-center gap-2 text-[13px] font-medium">
          {open ? "Hide order summary" : "Show order summary"}
          <Chevron className={cn("transition-transform duration-300", open && "rotate-180")} />
        </span>
        <span className="text-[15px] font-semibold text-blue tabular-nums">
          {ready ? money(totals.totalUsd) : <Placeholder className="w-20" />}
        </span>
      </button>

      <div
        id={panelId}
        className={cn("px-5 pb-6 min-[900px]:block min-[900px]:p-7 compact:p-5", open ? "block" : "hidden")}
      >
        <div className="flex items-center justify-between gap-4 border-t border-line pt-5 min-[900px]:border-t-0 min-[900px]:pt-0">
          <h2 className="text-[17px] font-medium tracking-[-0.01em] compact:text-[15px]">
            Order summary
            {ready && totals.units > 0 && (
              <span className="ml-2 text-[12.5px] font-normal text-soft tabular-nums">
                {totals.units} {totals.units === 1 ? "item" : "items"}
              </span>
            )}
          </h2>
          <label className="relative flex items-center">
            <span className="sr-only">Currency</span>
            <select
              value={currency.code}
              onChange={(event) => onCurrencyChange(event.target.value)}
              className="h-8 appearance-none rounded-[2px] border border-black/15 bg-white pr-7 pl-2.5 text-[12px] font-medium tracking-[0.04em] outline-none hover:border-black/30 focus-visible:border-ink focus-visible:ring-1 focus-visible:ring-ink"
            >
              {currencies.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.code}
                </option>
              ))}
            </select>
            <Chevron className="pointer-events-none absolute right-2" />
          </label>
        </div>

        {/* A long bag scrolls inside the list on wide screens, so the total and pay button stay in view. */}
        <ul className="mt-4 flex flex-col divide-y divide-line min-[900px]:max-h-[184px] min-[900px]:overflow-y-auto min-[900px]:overscroll-contain compact:mt-3 compact:max-h-[140px]">
          {ready
            ? sorted.map((line) => (
                <SummaryLine
                  key={lineKey({ productId: line.product.id, size: line.size })}
                  line={line}
                  issue={issueOf(line)}
                  price={money(line.lineUsd)}
                  onFix={(qty) => onFixLine(line, qty)}
                />
              ))
            : [0, 1].map((key) => (
                <li key={key} className="flex gap-4 py-3 first:pt-0 compact:gap-3 compact:py-2.5" aria-hidden="true">
                  <Placeholder className="h-[72px] w-[56px] compact:h-[52px] compact:w-[42px]" />
                  <div className="flex flex-1 flex-col gap-2 pt-1">
                    <Placeholder className="w-2/3" />
                    <Placeholder className="w-1/2" />
                  </div>
                </li>
              ))}
        </ul>

        <form
          className="mt-1 flex gap-2 border-t border-line pt-4 compact:pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            notify("Coupons are under development", "info", "Codes cannot be applied yet.");
          }}
        >
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Coupon code</span>
            <TagIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-soft" />
            <input
              value={coupon}
              onChange={(event) => setCoupon(event.target.value.toUpperCase())}
              placeholder="Coupon code"
              autoComplete="off"
              maxLength={24}
              className="h-11 w-full rounded-[2px] border border-black/15 bg-white pr-3 pl-9 text-[16px] tracking-[0.04em] outline-none placeholder:tracking-normal placeholder:text-[#9a9a9a] hover:border-black/30 focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-[13px] compact:h-10"
            />
          </label>
          <button
            type="submit"
            className="h-11 rounded-[2px] border border-ink px-5 text-[13px] font-medium transition-colors duration-200 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink compact:h-10"
          >
            Apply
          </button>
        </form>

        <dl className="mt-5 flex flex-col gap-2.5 text-[13.5px] compact:mt-3 compact:gap-1.5 compact:text-[13px]">
          <div className="flex justify-between gap-4">
            <dt className="text-soft">Subtotal</dt>
            <dd className="tabular-nums">{ready ? money(totals.subtotalUsd) : <Placeholder className="w-16" />}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-soft">{deliveryLabel}</dt>
            <dd className="tabular-nums">
              {!ready ? <Placeholder className="w-12" /> : totals.deliveryUsd === 0 ? "Free" : money(totals.deliveryUsd)}
            </dd>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-3.5 compact:mt-1.5 compact:pt-2.5">
            <dt className="text-[15px] font-medium compact:text-[14px]">Total</dt>
            <dd className="text-[22px] font-semibold compact:text-[19px] tracking-[-0.02em] text-blue tabular-nums">
              {ready ? money(totals.totalUsd) : <Placeholder className="w-24" />}
            </dd>
          </div>
        </dl>

        {ready && totals.savingsUsd > 0 && (
          <p className="mt-4 flex items-center justify-between gap-4 rounded-[3px] bg-ok-bg px-4 py-3 text-[13px] font-medium text-ok compact:mt-3 compact:px-3 compact:py-2 compact:text-[12px]">
            <span>{fulfilment === "pickup" ? "Pickup saves you the delivery fee" : "Free delivery unlocked"}</span>
            <span className="tabular-nums">−{money(totals.savingsUsd)}</span>
          </p>
        )}
        {ready && totals.toFreeDeliveryUsd > 0 && (
          <p className="mt-4 rounded-[3px] border border-dashed border-black/15 px-4 py-3 text-[12.5px] text-soft compact:mt-3 compact:px-3 compact:py-2 compact:text-[12px]">
            Add <span className="font-medium text-ink tabular-nums">{money(totals.toFreeDeliveryUsd)}</span> more for
            free delivery.
          </p>
        )}

        {currency.code !== "USD" && (
          <p className="mt-3 text-[11.5px] leading-[1.5] text-soft compact:mt-2.5 compact:text-[11px]">
            Converted from USD at{" "}
            {exchangeRates.source === "live" && exchangeRates.as_of
              ? `the ${readableDate(exchangeRates.as_of)} rate`
              : "the store's rate"}
            .
          </p>
        )}

        {action && <div className="mt-5 max-[899px]:hidden compact:mt-3.5">{action}</div>}
      </div>
    </aside>
  );
}

/** Props of {@link SummaryLine}. */
interface SummaryLineProps {
  line: OrderLine;
  /** Why the line cannot be ordered as it is, if so. */
  issue: LineIssue | undefined;
  /** The formatted line total. */
  price: string;
  /** Sets the quantity that can be ordered; 0 removes the line. */
  onFix: (qty: number) => void;
}

/**
 * One item of the order, with a one-click fix when stock or a drop no longer allows it.
 * @param props - The line, its issue, its price and the fix handler.
 * @returns The list item.
 */
function SummaryLine({ line, issue, price, onFix }: SummaryLineProps) {
  return (
    <li className="flex gap-4 py-3 first:pt-0 compact:gap-3 compact:py-2.5">
      <CropThumb
        src={line.look.image_url}
        x={line.product.hotspot_x}
        y={line.product.hotspot_y}
        zoom={line.product.crop_zoom * FLY.zoomFactor}
        className="h-[72px] w-[56px] shrink-0 compact:h-[52px] compact:w-[42px]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-px leading-[1.35]">
        <p className="truncate text-[13.5px] font-medium compact:text-[13px]">{productName(line.product)}</p>
        <p className="truncate text-[12px] text-soft compact:text-[11.5px]">
          {collabName(line.look)} · {line.product.colour_name}
        </p>
        <p className="text-[12px] text-soft tabular-nums compact:text-[11.5px]">
          Size {line.size} · Qty {line.qty}
        </p>
        {issue && (
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-[12px] text-error compact:text-[11.5px]">
            {issue.message}
            <button
              type="button"
              onClick={() => onFix(issue.max)}
              aria-label={
                issue.max > 0
                  ? `Change ${productName(line.product)}, size ${line.size}, to ${issue.max}`
                  : `Remove ${productName(line.product)}, size ${line.size}`
              }
              className="-my-1.5 py-1.5 font-medium text-ink underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              {issue.max > 0 ? `Change to ${issue.max}` : "Remove"}
            </button>
          </p>
        )}
      </div>
      <p className="shrink-0 text-[13.5px] text-blue tabular-nums compact:text-[13px]">{price}</p>
    </li>
  );
}

/**
 * A grey loading bar shown until the bag is read.
 * @param props - Size classes.
 * @returns The placeholder.
 */
export function Placeholder({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block h-3.5 animate-pulse rounded-[2px] bg-black/[0.07]", className)} />;
}
