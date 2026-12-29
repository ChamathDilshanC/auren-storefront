"use client";

/**
 * @file OrderConfirmation.tsx
 * @description The step after a saved order: a thank-you with the order details beside
 * the Kokonut receipt printer, which prints the order's receipt (pull it down to tear it off).
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module storefront/components/checkout
 */

import Link from "next/link";
import { useEffect, useRef } from "react";

import ReceiptPrinter from "@/components/ui/kokonut-receipt-printer";
import type { PlacedOrder } from "@/lib/checkout/order";
import { productName } from "@/lib/lookbook/format";
import { convertUsd, formatMoney, formatUsdIn } from "@/lib/lookbook/money";

import { CheckIcon } from "./checkout-icons";

/** Props of {@link OrderConfirmation}. */
export interface OrderConfirmationProps {
  order: PlacedOrder;
  storeName: string;
}

/**
 * Formats the order time like a till receipt: "28 Dec 2026 · 14:05".
 * @param iso - ISO timestamp.
 * @returns The receipt date.
 */
function receiptDate(iso: string): string {
  const date = new Date(iso);
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${day} · ${time}`;
}

/**
 * The order confirmation. Focus moves to its heading so screen readers announce the result.
 * @param props - The frozen order and the store name.
 * @returns The confirmation.
 */
export function OrderConfirmation({ order, storeName }: OrderConfirmationProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { currency, totals } = order;
  const firstName = order.contactName.trim().split(/\s+/)[0] ?? "";

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const details: [string, string][] = [
    ["Order", order.number],
    ["Email", order.email],
    [order.fulfilment === "pickup" ? "Pickup" : "Deliver to", order.deliverTo ?? "Collect in store once we confirm it is ready"],
    ["Payment", order.paymentLabel],
    ["Total", formatUsdIn(totals.totalUsd, currency)],
  ];

  return (
    <div className="grid items-start gap-12 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[1100px]:grid-cols-[minmax(0,600px)_auto] min-[1100px]:justify-center min-[1100px]:gap-[calc(var(--co-gap-column)*1.5)]">
      <div className="max-w-[600px]">
        <span className="grid size-11 place-items-center rounded-full bg-ok-bg text-ok">
          <CheckIcon className="size-5" />
        </span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-6 text-[clamp(28px,4vw,44px)] leading-[1.02] font-medium tracking-[-0.035em] outline-none"
        >
          Thank you{firstName ? `, ${firstName}` : ""}.
          <br />
          Your order is confirmed.
        </h1>
        <p className="mt-4 text-(length:--co-text) leading-[1.6] text-soft">
          The store has your order. Payments run in test mode, so no money was taken. Your receipt is printing
          now: pull it down to tear it off.
        </p>

        <dl className="mt-8 divide-y divide-line border-y border-line text-(length:--co-text)">
          {details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-(--co-option-y)">
              <dt className="shrink-0 text-soft">{label}</dt>
              <dd className={label === "Total" ? "text-right font-semibold text-blue tabular-nums" : "text-right"}>
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <Link
          href="/"
          className="mt-8 inline-flex h-[52px] items-center justify-center rounded-[3px] bg-ink px-8 text-[13.5px] font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Continue shopping
        </Link>
      </div>

      <div className="flex justify-center min-[900px]:justify-end">
        <ReceiptPrinter
          className="h-[34rem] w-[19rem]"
          merchant={storeName}
          order={order.number}
          date={receiptDate(order.placedAt)}
          items={order.lines.map((line) => ({
            name: `${productName(line.product)} · ${line.size}`,
            quantity: line.qty,
            price: convertUsd(line.product.price_usd, currency),
          }))}
          tax={0}
          lines={[
            {
              label: order.fulfilment === "pickup" ? "Store pickup" : "Delivery",
              amount: convertUsd(totals.deliveryUsd, currency),
            },
          ]}
          formatAmount={(amount) => formatMoney(amount, currency)}
          paymentNote={order.paymentLabel}
          footer="Thank you · test mode, no payment taken"
        />
      </div>
    </div>
  );
}
