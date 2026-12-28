"use client";

/**
 * @file OrderSummary.tsx
 * @description The checkout's order summary: line items with crop thumbnails, a currency picker,
 * the coupon field (under development), subtotal / delivery / total, the delivery saving and the
 * exchange-rate note. Sticky beside the form on wide screens; a collapsible panel above it on
 * phones and tablets.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import { useId, useState } from "react";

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
  totals: OrderTotals;
  fulfilment: Fulfilment;
  currency: Currency;
  currencies: Currency[];
  onCurrencyChange: (code: string) => void;
  exchangeRates: ExchangeRates;
  /** False until the bag has been read from storage (server render). */
  ready: boolean;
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
  totals,
  fulfilment,
  currency,
  currencies,
  onCurrencyChange,
  exchangeRates,
  ready,
  className,
}: OrderSummaryProps) {
  const [open, setOpen] = useState(false);
  const [coupon, setCoupon] = useState("");
  const panelId = useId();
  const money = (usd: number) => formatUsdIn(usd, currency);
  const deliveryLabel = fulfilment === "pickup" ? "Store pickup" : "Delivery";

  return (
    <aside
      aria-label="Order summary"
      className={cn("rounded-[3px] bg-paper min-[900px]:sticky min-[900px]:top-24", className)}
    >
      {/* Phones and tablets: the summary folds away above the form. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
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

      <div id={panelId} className={cn("px-5 pb-6 min-[900px]:block min-[900px]:p-7", open ? "block" : "hidden")}>
        <div className="flex items-center justify-between gap-4 border-t border-line pt-5 min-[900px]:border-t-0 min-[900px]:pt-0">
          <h2 className="text-[17px] font-medium tracking-[-0.01em]">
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

        <ul className="mt-5 flex flex-col divide-y divide-line">
          {ready
            ? lines.map((line) => (
                <li key={`${line.product.id}:${line.size}`} className="flex gap-4 py-4 first:pt-0">
                  <CropThumb
                    src={line.look.image_url}
                    x={line.product.hotspot_x}
                    y={line.product.hotspot_y}
                    zoom={line.product.crop_zoom * FLY.zoomFactor}
                    className="h-[84px] w-[66px] shrink-0"
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate text-[13.5px] font-medium">{productName(line.product)}</p>
                    <p className="truncate text-[12px] text-soft">
                      {collabName(line.look)} · {line.product.colour_name}
                    </p>
                    <p className="text-[12px] text-soft tabular-nums">
                      Size {line.size} · Qty {line.qty}
                    </p>
                  </div>
                  <p className="shrink-0 text-[13.5px] text-blue tabular-nums">{money(line.lineUsd)}</p>
                </li>
              ))
            : [0, 1].map((key) => (
                <li key={key} className="flex gap-4 py-4 first:pt-0" aria-hidden="true">
                  <Placeholder className="h-[84px] w-[66px]" />
                  <div className="flex flex-1 flex-col gap-2 pt-1">
                    <Placeholder className="w-2/3" />
                    <Placeholder className="w-1/2" />
                  </div>
                </li>
              ))}
        </ul>

        <form
          className="mt-2 flex gap-2 border-t border-line pt-5"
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
              className="h-11 w-full rounded-[2px] border border-black/15 bg-white pr-3 pl-9 text-[16px] tracking-[0.04em] outline-none placeholder:tracking-normal placeholder:text-[#9a9a9a] hover:border-black/30 focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-[13px]"
            />
          </label>
          <button
            type="submit"
            className="h-11 rounded-[2px] border border-ink px-5 text-[13px] font-medium transition-colors duration-200 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Apply
          </button>
        </form>

        <dl className="mt-6 flex flex-col gap-2.5 text-[13px]">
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
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-4">
            <dt className="text-[15px] font-medium">Total</dt>
            <dd className="text-[20px] font-semibold tracking-[-0.02em] text-blue tabular-nums">
              {ready ? money(totals.totalUsd) : <Placeholder className="w-24" />}
            </dd>
          </div>
        </dl>

        {ready && totals.savingsUsd > 0 && (
          <p className="mt-5 flex items-center justify-between gap-4 rounded-[3px] bg-ok-bg px-4 py-3 text-[13px] font-medium text-ok">
            <span>{fulfilment === "pickup" ? "Pickup saves you the delivery fee" : "Free delivery unlocked"}</span>
            <span className="tabular-nums">−{money(totals.savingsUsd)}</span>
          </p>
        )}
        {ready && totals.toFreeDeliveryUsd > 0 && (
          <p className="mt-5 rounded-[3px] border border-dashed border-black/15 px-4 py-3 text-[12.5px] text-soft">
            Add <span className="font-medium text-ink tabular-nums">{money(totals.toFreeDeliveryUsd)}</span> more for
            free delivery.
          </p>
        )}

        {currency.code !== "USD" && (
          <p className="mt-5 text-[11.5px] leading-[1.5] text-soft">
            Prices are set in USD and shown in {currency.code} at{" "}
            {exchangeRates.source === "live" && exchangeRates.as_of
              ? `the daily rate of ${readableDate(exchangeRates.as_of)}`
              : "the store's rate"}
            .
          </p>
        )}
      </div>
    </aside>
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
