"use client";

/**
 * @file OrderSummary.tsx
 * @description The checkout's order summary: line items with crop thumbnails (and a fix for the
 * ones that can no longer be ordered as they are), a currency picker, the coupon field (under
 * development, opened on demand), subtotal / delivery / total, the exchange-rate note, the
 * progress to free delivery or the saving and, from 900 px, the pay action. Sticky beside the
 * form from 900 px; a collapsible panel above it on phones, where the pay action moves to a
 * fixed bar.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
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
  const panelId = useId();
  // The list scrolls, so lines that need a decision go to the top of it.
  const issueOf = (line: OrderLine) => issues.get(lineKey({ productId: line.product.id, size: line.size }));
  const sorted = [...lines].sort((a, b) => Number(Boolean(issueOf(b))) - Number(Boolean(issueOf(a))));
  const money = (usd: number) => formatUsdIn(usd, currency);
  const deliveryLabel = fulfilment === "pickup" ? "Store pickup" : "Delivery";

  return (
    <aside
      aria-label="Order summary"
      className={cn("rounded-[4px] bg-paper min-[900px]:sticky min-[900px]:top-[calc(var(--co-header)+24px)]", className)}
    >
      {/* Phones and tablets: the summary folds away above the form. */}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setToggled(!open)}
        className="flex w-full items-center justify-between gap-4 px-5 py-[18px] text-left min-[900px]:hidden"
      >
        <span className="flex items-center gap-2 text-(length:--co-small) font-medium">
          {open ? "Hide order summary" : "Show order summary"}
          <Chevron className={cn("transition-transform duration-300", open && "rotate-180")} />
        </span>
        <span className="text-(length:--co-text) font-semibold text-blue tabular-nums">
          {ready ? money(totals.totalUsd) : <Placeholder className="w-20" />}
        </span>
      </button>

      <div
        id={panelId}
        className={cn(
          "flex-col gap-(--co-gap-field) px-5 pb-6 min-[900px]:flex min-[900px]:p-(--co-panel)",
          open ? "flex" : "hidden",
        )}
      >
        <div className="flex items-center justify-between gap-4 border-t border-line pt-5 min-[900px]:border-t-0 min-[900px]:pt-0">
          <h2 className="text-(length:--co-title) leading-[1.35] font-medium tracking-[-0.015em]">
            Order summary
            {ready && totals.units > 0 && (
              <span className="ml-2.5 text-(length:--co-small) font-normal tracking-normal text-soft tabular-nums">
                {totals.units} {totals.units === 1 ? "item" : "items"}
              </span>
            )}
          </h2>
          <label className="relative flex items-center">
            <span className="sr-only">Currency</span>
            <select
              value={currency.code}
              onChange={(event) => onCurrencyChange(event.target.value)}
              className="h-8 appearance-none rounded-[3px] border border-black/15 bg-white pr-7 pl-3 text-(length:--co-small) font-medium tracking-[0.04em] outline-none hover:border-black/30 focus-visible:border-ink focus-visible:ring-1 focus-visible:ring-ink"
            >
              {currencies.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.code}
                </option>
              ))}
            </select>
            <Chevron className="pointer-events-none absolute right-2.5" />
          </label>
        </div>

        {/* A long bag scrolls inside the list on wide screens, so the total and pay button stay in view. */}
        <ul className="flex flex-col gap-(--co-option-y) min-[900px]:max-h-[calc(var(--co-thumb)*2+var(--co-option-y))] min-[900px]:overflow-y-auto min-[900px]:overscroll-contain min-[900px]:[scrollbar-width:thin]">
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
                <li key={key} className="flex gap-4" aria-hidden="true">
                  <Placeholder className="h-(--co-thumb) w-[calc(var(--co-thumb)*0.78)]" />
                  <div className="flex flex-1 flex-col gap-2 pt-1">
                    <Placeholder className="w-2/3" />
                    <Placeholder className="w-1/2" />
                  </div>
                </li>
              ))}
        </ul>

        <dl className="flex flex-col gap-[calc(var(--co-gap-label)*1.4)] border-t border-line pt-(--co-gap-field) text-(length:--co-text)">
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
          <div className="mt-1 flex items-baseline justify-between gap-4">
            <dt className="font-medium">Total</dt>
            <dd className="text-[calc(var(--co-title)*1.2)] leading-[1.25] font-semibold tracking-[-0.02em] text-blue tabular-nums">
              {ready ? money(totals.totalUsd) : <Placeholder className="w-24" />}
            </dd>
          </div>
        </dl>

        {currency.code !== "USD" && (
          <p className="-mt-[calc(var(--co-gap-field)*0.6)] text-right text-(length:--co-small) leading-[1.5] text-soft">
            Converted from USD at{" "}
            {exchangeRates.source === "live" && exchangeRates.as_of
              ? `the ${readableDate(exchangeRates.as_of)} rate`
              : "the store's rate"}
          </p>
        )}

        {ready && totals.savingsUsd > 0 && (
          <p className="flex items-center justify-between gap-4 rounded-[3px] bg-ok-bg px-4 py-2.5 text-(length:--co-small) font-medium text-ok">
            <span>{fulfilment === "pickup" ? "Pickup saves you the delivery fee" : "Free delivery unlocked"}</span>
            <span className="tabular-nums">−{money(totals.savingsUsd)}</span>
          </p>
        )}
        {ready && totals.toFreeDeliveryUsd > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-(length:--co-small) leading-[1.5] text-soft">
              Add <span className="font-medium text-ink tabular-nums">{money(totals.toFreeDeliveryUsd)}</span> more for
              free delivery
            </p>
            {/* The sentence above says the same, so the bar is decoration for screen readers. */}
            <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-black/10">
              <span
                className="block h-full rounded-full bg-ink transition-[width] duration-500"
                style={{ width: `${(totals.subtotalUsd / (totals.subtotalUsd + totals.toFreeDeliveryUsd)) * 100}%` }}
              />
            </span>
          </div>
        )}

        <CouponField />

        {action && <div className="max-[899px]:hidden">{action}</div>}
      </div>
    </aside>
  );
}

/**
 * The coupon field, behind a link so an empty box does not send shoppers off to hunt for a code.
 * It is a placeholder: applying a code only explains that coupons are under development.
 * @returns The link, or the opened field.
 */
function CouponField() {
  const [open, setOpen] = useState(false);
  const [coupon, setCoupon] = useState("");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-my-1 inline-flex items-center gap-2 self-start py-1 text-(length:--co-small) font-medium underline decoration-black/25 underline-offset-4 transition-colors hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <TagIcon className="size-4 text-soft" />
        Add a coupon code
      </button>
    );
  }
  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        notify("Coupons are under development", "info", "Codes cannot be applied yet.");
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">Coupon code</span>
        <input
          // Opened by the shopper's own click, so moving the focus here is expected.
          autoFocus
          value={coupon}
          onChange={(event) => setCoupon(event.target.value.toUpperCase())}
          placeholder="Coupon code"
          autoComplete="off"
          maxLength={24}
          className="h-10 w-full rounded-[3px] border border-black/15 bg-white px-3.5 text-[16px] tracking-[0.04em] outline-none placeholder:tracking-normal placeholder:text-[#9a9a9a] hover:border-black/30 focus:border-ink focus:ring-1 focus:ring-ink min-[640px]:text-(length:--co-small)"
        />
      </label>
      <button
        type="submit"
        className="h-10 rounded-[3px] border border-ink px-5 text-(length:--co-small) font-medium transition-colors duration-200 hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        Apply
      </button>
    </form>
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
    <li className="flex gap-4">
      <CropThumb
        src={line.look.image_url}
        x={line.product.hotspot_x}
        y={line.product.hotspot_y}
        zoom={line.product.crop_zoom * FLY.zoomFactor}
        className="h-(--co-thumb) w-[calc(var(--co-thumb)*0.78)] shrink-0 rounded-[2px]"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-px text-(length:--co-small) leading-[1.45] text-soft">
        <p className="truncate text-(length:--co-text) font-medium text-ink">{productName(line.product)}</p>
        <p className="truncate">
          {collabName(line.look)} · {line.product.colour_name}
        </p>
        {/* The price sits here, not beside the name: a long rupee price would cut the name off. */}
        <p className="flex items-baseline justify-between gap-3 tabular-nums">
          <span>
            Size {line.size} · Qty {line.qty}
          </span>
          <span className="text-(length:--co-text) leading-none text-blue">{price}</span>
        </p>
        {issue && (
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2.5 text-error">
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
