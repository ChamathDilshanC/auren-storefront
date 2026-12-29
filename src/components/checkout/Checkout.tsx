"use client";

/**
 * @file Checkout.tsx
 * @description The checkout page: contact, delivery (with its address) or store pickup, payment
 * (test-mode card, cash on delivery, pay at pickup; buy-now-pay-later providers and wallets
 * shown with their logos as under development) and the order summary. On desktop everything
 * fits one screen in three columns with the pay button in the summary, and its sizes grow with
 * the screen (`--co-*` in globals.css); phones get a fixed pay bar. A field shows its error once
 * the shopper leaves it. Confirming saves the order with the store, clears the bag and shows
 * the confirmation with a printed receipt; a refusal (sold out, price changed, drop over) says
 * what to do and reloads the catalog. Payment is in test mode. Card details stay in component
 * state: never sent, stored or logged.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-29
 * @module storefront/components/checkout
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FocusEvent, type FormEvent, type ReactNode, useMemo, useRef, useState } from "react";

import { findLineIssues, indexDrops } from "@/lib/catalog/availability";
import type { Catalog } from "@/lib/catalog/types";
import {
  type CardBrand,
  type CardInput,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  lastFour,
  PRIMARY_TEST_CARD,
  sampleExpiry,
} from "@/lib/checkout/cards";
import {
  buildOrderLines,
  computeOrderTotals,
  type Fulfilment,
  indexProducts,
  type OrderLine,
  type PlacedOrder,
} from "@/lib/checkout/order";
import {
  buildOrderRequest,
  describeFailure,
  failureOf,
  isStaleCatalog,
  type OrderKey,
  orderKeyFor,
  type OrderReceipt,
} from "@/lib/checkout/order-request";
import {
  type PaymentId,
  paymentOptionsFor,
  reconcilePayment,
  UPCOMING_KIND_LABEL,
  UPCOMING_METHODS,
  type UpcomingMethodId,
} from "@/lib/checkout/payment-methods";
import { sendOrder } from "@/lib/checkout/send-order";
import {
  type AddressInput,
  type CheckoutErrors,
  type CheckoutForm,
  type ContactInput,
  COUNTRIES,
  errorsToShow,
  firstInvalidField,
  validateCheckout,
} from "@/lib/checkout/validation";
import { parseStoredBag, setLineQty } from "@/lib/lookbook/bag";
import { STORAGE_KEYS } from "@/lib/lookbook/constants";
import { firstSentence } from "@/lib/lookbook/format";
import { formatUsdIn, resolveCurrency } from "@/lib/lookbook/money";
import { notify, notifyProgress, notifyUnderDevelopment } from "@/lib/notify";
import { useNow } from "@/lib/use-now";
import { useStoredValue, writeStoredValue } from "@/lib/use-stored-value";
import { cn } from "@/lib/utils";

import { OptionGroup, OptionRow, Section, SelectField, TextField } from "./checkout-fields";
import { ArrowLeftIcon, CardIcon, CashIcon, LockIcon, StoreIcon, TruckIcon } from "./checkout-icons";
import { OrderConfirmation } from "./OrderConfirmation";
import { OrderSummary, Placeholder } from "./OrderSummary";
import { PaymentLogo } from "./payment-logos";

/** How often drops are checked while the shopper fills in the form. */
const DROP_CHECK_MS = 5000;

const EMPTY_CARD: CardInput = { name: "", number: "", expiry: "", cvc: "" };
const INITIAL_FORM: CheckoutForm = {
  fulfilment: "delivery",
  payment: "card",
  contact: { fullName: "", email: "", phone: "" },
  address: { line1: "", line2: "", city: "", postalCode: "", country: COUNTRIES[0] },
  card: EMPTY_CARD,
};
const NO_ERRORS: CheckoutErrors = { contact: {}, address: {}, card: {} };
const NO_FIELDS: ReadonlySet<string> = new Set();

const BRAND_LABEL = { visa: "Visa", mastercard: "Mastercard", amex: "Amex", unknown: "" } as const;
const PAYMENT_ICON: Record<PaymentId, typeof CardIcon> = { card: CardIcon, cod: CashIcon, pickup: StoreIcon };
/** The pay buttons live outside the form (summary, phone bar) and submit it through `form`. */
const FORM_ID = "checkout-form";
/**
 * Logo heights that give the upcoming providers a similar visual weight. They are deliberately
 * small: a row of extras must not compete with the methods that work.
 */
const UPCOMING_LOGO_SIZE: Record<UpcomingMethodId, string> = {
  koko: "h-[13px]",
  mintpay: "h-[11px]",
  payzy: "h-[13px]",
  "apple-pay": "h-[17px]",
  "google-pay": "h-[14px]",
  paypal: "h-[13px]",
};
/**
 * The header and page share one centred column: up to 1560 px of content, so wide screens keep
 * space on both sides, with the page's side padding below that.
 */
const PAGE_COLUMN = "mx-auto w-full max-w-[1680px] px-[var(--pad)] min-[1100px]:px-[clamp(28px,5.5vw-32px,60px)]";
/** Name and phone share a row, except on phones, where half a row cuts a long name off. */
const WIDE_ON_PHONES = "@min-[280px]:max-[639px]:col-span-2";
/** The reassurance line under the submit button, per payment method. */
const PAYMENT_NOTE: Record<PaymentId, string> = {
  card: "Test mode: nothing is charged, and card details never leave this browser tab.",
  cod: "Nothing is paid online: pay the courier in cash.",
  pickup: "Nothing is paid online: pay when you collect.",
};
/** What happens to the rest of the form. */
const PRIVACY_NOTE = "Your contact details are saved with the order so the store can handle it.";

/** Props of {@link Checkout}. */
export interface CheckoutProps {
  /** The published catalog; every price comes from it, never from storage. */
  catalog: Catalog;
}

/**
 * The checkout. Reads the bag and currency the lookbook stored (client only), checks a field
 * when it is left and everything on submit, and focuses the first invalid field.
 * @param props - The catalog.
 * @returns The checkout page body.
 */
export function Checkout({ catalog }: CheckoutProps) {
  const storedBag = useStoredValue(STORAGE_KEYS.bag);
  const storedCurrency = useStoredValue(STORAGE_KEYS.currency);
  const ready = storedBag !== undefined;

  const now = useNow(DROP_CHECK_MS);
  const router = useRouter();

  const entries = useMemo(() => indexProducts(catalog.looks), [catalog.looks]);
  const products = useMemo(() => new Map([...entries].map(([id, entry]) => [id, entry.product])), [entries]);
  const drops = useMemo(() => indexDrops(catalog.drops), [catalog.drops]);
  const bag = useMemo(() => parseStoredBag(storedBag ?? null, products), [storedBag, products]);
  const lines = useMemo(() => buildOrderLines(bag, entries), [bag, entries]);
  const issues = useMemo(() => findLineIssues(bag, products, drops, now ?? 0), [bag, products, drops, now]);
  const currency = resolveCurrency(catalog.currencies, storedCurrency ?? null, catalog.settings.default_currency);

  const [form, setForm] = useState<CheckoutForm>(INITIAL_FORM);
  // Null until a field is finished or an order is tried; afterwards errors follow every edit.
  const [errors, setErrors] = useState<CheckoutErrors | null>(null);
  /** Fields that were filled in and left. Only their errors show until an order is tried. */
  const [finished, setFinished] = useState(NO_FIELDS);
  const [tried, setTried] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [lastOrder, setLastOrder] = useState<PlacedOrder | null>(null);
  /** Why the last attempt was not placed; cleared by the next one and by a fix in the summary. */
  const [failure, setFailure] = useState<string | null>(null);
  const orderKeyRef = useRef<OrderKey | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Next.js keeps this page mounted while the shopper browses on, so a confirmation steps aside
  // as soon as there is something new in the bag.
  const placed = lines.length === 0 ? lastOrder : null;

  const { settings } = catalog;
  const totals = computeOrderTotals(lines, settings, form.fulfilment);
  const shown = !errors ? NO_ERRORS : tried ? errors : errorsToShow(errors, finished);
  const money = (usd: number) => formatUsdIn(usd, currency);
  const brand = detectBrand(form.card.number.replace(/\D/g, ""));

  const update = (next: CheckoutForm) => {
    setForm(next);
    if (errors) setErrors(validateCheckout(next, new Date()));
  };
  const setContact = (key: keyof ContactInput) => (value: string) =>
    update({ ...form, contact: { ...form.contact, [key]: value } });
  const setAddress = (key: keyof AddressInput) => (value: string) =>
    update({ ...form, address: { ...form.address, [key]: value } });
  const setCard = (key: keyof CardInput) => (value: string) =>
    update({ ...form, card: { ...form.card, [key]: value } });
  const setFulfilment = (value: string) => {
    const fulfilment = value as Fulfilment;
    update({ ...form, fulfilment, payment: reconcilePayment(form.payment, fulfilment) });
  };

  /** Checks a field when the shopper leaves it. An empty one is only reported on submit. */
  const finishField = ({ target }: FocusEvent<HTMLFormElement>) => {
    if (!(target instanceof HTMLInputElement) || !target.id || !target.value.trim()) return;
    const { id } = target;
    setFinished((current) => (current.has(id) ? current : new Set(current).add(id)));
    setErrors(validateCheckout(form, new Date()));
  };

  const fillTestCard = () =>
    update({
      ...form,
      card: {
        name: form.card.name || form.contact.fullName || "Test Shopper",
        number: formatCardNumber(PRIMARY_TEST_CARD.number),
        expiry: sampleExpiry(new Date()),
        cvc: "123",
      },
    });

  const paymentLabel = (): string => {
    if (form.payment === "cod") return "Cash on delivery";
    if (form.payment === "pickup") return "Pay at pickup";
    const label = BRAND_LABEL[brand] || "Card";
    return `Test ${label} •••• ${lastFour(form.card.number)}`;
  };

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (placing || lines.length === 0) return;
    const found = validateCheckout(form, new Date());
    setErrors(found);
    setTried(true);
    const invalid = firstInvalidField(found);
    if (invalid) {
      notify("Check the highlighted fields", "error");
      document.getElementById(invalid)?.focus();
      return;
    }

    if (issues.size > 0) {
      setFailure("Some items cannot be ordered as they are. Update them in the order summary to continue.");
      notify("Update your bag to continue", "error");
      return;
    }

    setPlacing(true);
    setFailure(null);
    const request = buildOrderRequest(form, lines, totals.totalUsd, currency.code);
    const orderKey = orderKeyFor(orderKeyRef.current, request, () => crypto.randomUUID());
    orderKeyRef.current = orderKey;
    let receipt: OrderReceipt;
    try {
      receipt = await notifyProgress(sendOrder({ ...request, idempotency_key: orderKey.key }), {
        loading: "Placing your order…",
        success: "Order confirmed",
        error: (reason) => (failureOf(reason).reason === "unconfirmed" ? "Order not confirmed" : "Order not placed"),
        successDetail: ({ number }) => `Order ${number}`,
        errorDetail: "The note by the pay button says why.",
      });
    } catch (error) {
      const failed = failureOf(error);
      setFailure(describeFailure(failed, products));
      setPlacing(false);
      // Show the stock and prices the store refused the order over.
      if (isStaleCatalog(failed.reason)) router.refresh();
      return;
    }

    const { address, contact } = form;
    const order: PlacedOrder = {
      number: receipt.number,
      placedAt: receipt.created_at,
      fulfilment: form.fulfilment,
      paymentLabel: paymentLabel(),
      currency,
      lines,
      totals,
      contactName: contact.fullName.trim(),
      email: contact.email.trim(),
      deliverTo:
        form.fulfilment === "delivery"
          ? [address.line1, address.line2, `${address.city} ${address.postalCode}`, address.country]
              .map((part) => part.trim())
              .filter(Boolean)
              .join(", ")
          : null,
    };

    orderKeyRef.current = null;
    writeStoredValue(STORAGE_KEYS.bag, "[]");
    // Card details are dropped as soon as the order is confirmed.
    setForm((current) => ({ ...current, card: EMPTY_CARD }));
    setErrors(null);
    setFinished(NO_FIELDS);
    setTried(false);
    setLastOrder(order);
    setPlacing(false);
    scrollRef.current?.scrollTo({ top: 0 });
    // The lookbook the shopper returns to must show the stock that is left now.
    router.refresh();
  }

  const fixLine = (line: OrderLine, qty: number) => {
    setFailure(null);
    writeStoredValue(STORAGE_KEYS.bag, JSON.stringify(setLineQty(bag, line.product.id, line.size, qty)));
  };

  const submitLabel =
    form.payment === "card" ? "Pay now" : form.payment === "cod" ? "Place order" : "Reserve for pickup";
  const total = ready ? money(totals.totalUsd) : null;
  const showForm = !placed && !(ready && lines.length === 0);
  // The page title is the header's "Checkout" until the confirmation brings its own heading.
  const Title = placed ? "p" : "h1";

  return (
    <div ref={scrollRef} className="checkout fixed inset-0 flex flex-col overflow-y-auto overscroll-contain bg-white text-ink">
      <header className="sticky top-0 z-20 shrink-0 border-b border-line bg-white/90 backdrop-blur-md">
        <div className={`${PAGE_COLUMN} grid h-(--co-header) grid-cols-[1fr_auto_1fr] items-center gap-4`}>
          <Link
            href="/"
            aria-label={`Back to the ${settings.store_name} lookbook`}
            className="-my-2 inline-flex items-center gap-2 justify-self-start py-2 pr-2 text-(length:--co-text) font-semibold tracking-[0.02em] transition-colors hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ArrowLeftIcon className="size-4" />
            {settings.store_name}
          </Link>
          <Title className="text-(length:--co-small) font-medium tracking-[0.2em] uppercase">Checkout</Title>
          <span
            title="Payments run in test mode: no money is taken."
            className="inline-flex items-center gap-1.5 justify-self-end rounded-full border border-black/15 px-3 py-1 text-(length:--co-small) font-medium"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e0a100]" />
            Test mode
          </span>
        </div>
      </header>

      {/* The form starts at a fixed distance from the header, so changing an option never moves
          it. The short pages (confirmation, empty bag) centre in the height that is left. */}
      <main
        className={cn(
          PAGE_COLUMN,
          "pt-6 pb-32 min-[900px]:pt-(--co-top) min-[900px]:pb-10 compact:pb-5",
          !showForm && "min-[1100px]:flex min-[1100px]:flex-1 min-[1100px]:flex-col min-[1100px]:justify-center",
        )}
      >
        {placed ? (
          <OrderConfirmation order={placed} storeName={settings.store_name} />
        ) : ready && lines.length === 0 ? (
          <EmptyBag />
        ) : (
          // Desktop (from 1100 px): details, payment and summary side by side with the pay button
          // in the summary, fitting one screen. Tablets: the form scrolls beside a sticky summary
          // that holds the pay button. Phones: one column and a fixed pay bar.
          <div className="grid grid-cols-1 items-start gap-10 min-[900px]:grid-cols-[minmax(0,1fr)_340px] min-[1100px]:grid-cols-[minmax(0,1fr)_var(--co-summary)] min-[1100px]:gap-(--co-gap-column)">
            <OrderSummary
              className="min-[900px]:order-2"
              lines={lines}
              issues={issues}
              onFixLine={fixLine}
              totals={totals}
              fulfilment={form.fulfilment}
              currency={currency}
              currencies={catalog.currencies}
              onCurrencyChange={(code) => writeStoredValue(STORAGE_KEYS.currency, code)}
              exchangeRates={catalog.exchange_rates}
              ready={ready}
              action={
                <div className="flex flex-col gap-4">
                  {failure && <OrderFailure message={failure} />}
                  <PayButton label={submitLabel} total={total} placing={placing} disabled={placing || !ready} />
                  <p className="flex items-start gap-2.5 text-(length:--co-small) leading-[1.5] text-soft">
                    <LockIcon className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      {PAYMENT_NOTE[form.payment]} {PRIVACY_NOTE}
                    </span>
                  </p>
                </div>
              }
            />

            <form
              id={FORM_ID}
              noValidate
              onSubmit={placeOrder}
              onBlur={finishField}
              aria-busy={placing}
              className="grid min-w-0 grid-cols-1 gap-x-(--co-gap-column) gap-y-(--co-gap-section) min-[900px]:order-1 min-[1100px]:grid-cols-2"
            >
              {/* Each column is a size container: two-up rows follow the column's own width. */}
              <div className="@container flex min-w-0 flex-col gap-(--co-gap-section)">
                <Section id="contact" step={1} title="Contact">
                  <FieldGrid>
                    <TextField
                      id="contact-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      placeholder="name@example.com"
                      value={form.contact.email}
                      onValueChange={setContact("email")}
                      error={shown.contact.email}
                      className="@min-[280px]:col-span-2"
                    />
                    <TextField
                      id="contact-fullName"
                      label="Full name"
                      autoComplete="name"
                      value={form.contact.fullName}
                      onValueChange={setContact("fullName")}
                      error={shown.contact.fullName}
                      className={WIDE_ON_PHONES}
                    />
                    <TextField
                      id="contact-phone"
                      label="Phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      placeholder="+94 77 123 4567"
                      value={form.contact.phone}
                      onValueChange={setContact("phone")}
                      error={shown.contact.phone}
                      className={WIDE_ON_PHONES}
                    />
                  </FieldGrid>
                </Section>

                <Section id="fulfilment" step={2} title="Delivery">
                  <OptionGroup
                    legend="Delivery method"
                    className="min-[900px]:max-[1099px]:grid-cols-2 compact:@min-[340px]:grid-cols-2"
                  >
                    <OptionRow
                      name="fulfilment"
                      value="delivery"
                      checked={form.fulfilment === "delivery"}
                      onSelect={setFulfilment}
                      icon={<TruckIcon className="size-[18px]" />}
                      title="Delivery"
                      description={firstSentence(settings.shipping_note) || "Tracked delivery to your door."}
                      aside={
                        ready ? (
                          totals.subtotalUsd >= settings.free_shipping_threshold_usd ? (
                            "Free"
                          ) : (
                            money(settings.shipping_fee_usd)
                          )
                        ) : (
                          <Placeholder className="w-10" />
                        )
                      }
                    />
                    <OptionRow
                      name="fulfilment"
                      value="pickup"
                      checked={form.fulfilment === "pickup"}
                      onSelect={setFulfilment}
                      icon={<StoreIcon className="size-[18px]" />}
                      title="Store pickup"
                      description={`Collect from the ${settings.store_name} store. We will contact you when it is ready.`}
                      aside="Free"
                    />
                  </OptionGroup>

                  {form.fulfilment === "delivery" && (
                    <FieldGrid>
                      <TextField
                        id="address-line1"
                        label="Street address"
                        autoComplete="address-line1"
                        value={form.address.line1}
                        onValueChange={setAddress("line1")}
                        error={shown.address.line1}
                        className="@min-[280px]:col-span-2"
                      />
                      <TextField
                        id="address-line2"
                        label="Apartment"
                        optional
                        autoComplete="address-line2"
                        value={form.address.line2}
                        onValueChange={setAddress("line2")}
                        error={shown.address.line2}
                      />
                      <TextField
                        id="address-city"
                        label="City"
                        autoComplete="address-level2"
                        value={form.address.city}
                        onValueChange={setAddress("city")}
                        error={shown.address.city}
                      />
                      <TextField
                        id="address-postalCode"
                        label="Postal code"
                        autoComplete="postal-code"
                        value={form.address.postalCode}
                        onValueChange={setAddress("postalCode")}
                        error={shown.address.postalCode}
                      />
                      <SelectField
                        id="address-country"
                        label="Country"
                        autoComplete="country-name"
                        value={form.address.country}
                        options={COUNTRIES}
                        onValueChange={setAddress("country")}
                        error={shown.address.country}
                      />
                    </FieldGrid>
                  )}
                </Section>
              </div>

              <div className="@container flex min-w-0 flex-col gap-(--co-gap-section)">
                <Section id="payment" step={3} title="Payment">
                  <OptionGroup legend="Payment method">
                    {paymentOptionsFor(form.fulfilment).map((option) => {
                      const Icon = PAYMENT_ICON[option.id];
                      return (
                        <OptionRow
                          key={option.id}
                          name="payment"
                          value={option.id}
                          checked={form.payment === option.id}
                          onSelect={(value) => update({ ...form, payment: value as PaymentId })}
                          icon={<Icon className="size-[18px]" />}
                          title={option.label}
                          aside={option.id === "card" ? <CardNetworks /> : undefined}
                        >
                          {option.id === "card" ? (
                            <CardFields
                              card={form.card}
                              errors={shown.card}
                              brand={brand}
                              onChange={setCard}
                              onFillTestCard={fillTestCard}
                            />
                          ) : (
                            <p className="pl-[30px] text-(length:--co-small) leading-[1.5] text-soft">
                              Pay <span className="font-medium text-ink tabular-nums">{total ?? "the total"}</span>
                              {option.id === "cod"
                                ? " in cash when the courier delivers your order."
                                : " in cash or by card when you collect your order."}
                            </p>
                          )}
                        </OptionRow>
                      );
                    })}
                  </OptionGroup>

                  <UpcomingMethods />
                  {/* Phones have no pay button in the summary to carry this note. */}
                  <p className="text-(length:--co-small) leading-[1.5] text-soft min-[900px]:hidden">
                    {PAYMENT_NOTE[form.payment]} {PRIVACY_NOTE}
                  </p>
                </Section>
              </div>
            </form>
          </div>
        )}
      </main>

      {showForm && (
        // Phones: the pay button stays in reach at the bottom of the screen.
        <div
          data-pay-bar
          className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-line bg-white/95 px-[var(--pad)] py-2.5 backdrop-blur-md min-[900px]:hidden"
        >
          {failure && <OrderFailure message={failure} />}
          <PayButton label={submitLabel} total={total} placing={placing} disabled={placing || !ready} />
        </div>
      )}
    </div>
  );
}

/**
 * Why the last attempt did not go through, beside the button that tries again. One copy shows
 * at a time (summary or phone bar), and it is announced when it appears.
 * @param props - The explanation.
 * @returns The alert.
 */
function OrderFailure({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-[3px] bg-[#fdf0ef] px-4 py-3 text-(length:--co-small) leading-[1.5] text-error">
      {message}
    </p>
  );
}

/** Props of {@link PayButton}. */
interface PayButtonProps {
  label: string;
  /** The formatted total, or null while the bag is being read. */
  total: string | null;
  placing: boolean;
  disabled: boolean;
}

/**
 * The submit button with the order total. It sits outside the form (in the summary, or the
 * phone bar) and submits it through the `form` attribute.
 * @param props - Label, total and busy state.
 * @returns The button.
 */
function PayButton({ label, total, placing, disabled }: PayButtonProps) {
  return (
    <button
      type="submit"
      form={FORM_ID}
      disabled={disabled}
      className="inline-flex h-12 w-full items-center justify-between gap-6 rounded-[3px] bg-ink px-5 text-(length:--co-text) font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:bg-[#3a3a3a] min-[900px]:h-[calc(var(--co-control)+6px)]"
    >
      <span className="flex items-center gap-2.5">
        {placing && (
          <span aria-hidden="true" className="size-3.5 animate-spin rounded-full border-[1.5px] border-white/30 border-t-white" />
        )}
        {placing ? "Processing…" : label}
      </span>
      <span className="tabular-nums">{total ?? <Placeholder className="w-16 bg-white/20" />}</span>
    </button>
  );
}

/**
 * A form row grid: one column, then two once the form column is wide enough.
 * @param props - The fields.
 * @returns The grid.
 */
function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-x-(--co-option-y) gap-y-(--co-gap-field) @min-[280px]:grid-cols-2">{children}</div>
  );
}

/**
 * The card networks accepted in test mode, as logos.
 * @returns The logo row.
 */
function CardNetworks() {
  return (
    <span className="flex items-center gap-2">
      <span className="sr-only">Visa, Mastercard or American Express</span>
      <PaymentLogo id="visa" className="h-2.5" />
      <PaymentLogo id="mastercard" className="h-3.5" />
      <PaymentLogo id="amex" className="h-3.5" />
    </span>
  );
}

/**
 * Buy-now-pay-later providers and wallets, as one quiet row of small logos. They are not built
 * yet: each tile is `aria-disabled` and only explains that with a toast.
 * @returns The logo row.
 */
function UpcomingMethods() {
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-baseline justify-between gap-3 text-(length:--co-small) text-soft">
        More ways to pay
        <span>Under development</span>
      </p>
      <ul className="grid grid-cols-3 gap-2 @min-[330px]:grid-cols-6">
        {UPCOMING_METHODS.map((method) => (
          <li key={method.id}>
            <button
              type="button"
              aria-disabled="true"
              aria-label={`${method.label}, ${UPCOMING_KIND_LABEL[method.kind].toLowerCase()}: under development`}
              title={`${method.label}: under development`}
              onClick={() => notifyUnderDevelopment(method.label)}
              className="grid h-9 w-full place-items-center rounded-[3px] bg-paper px-1.5 transition-colors duration-200 hover:bg-black/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <PaymentLogo id={method.id} className={cn("max-w-full object-contain", UPCOMING_LOGO_SIZE[method.id])} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Props of {@link CardFields}. */
interface CardFieldsProps {
  card: CardInput;
  errors: CheckoutErrors["card"];
  brand: CardBrand;
  onChange: (key: keyof CardInput) => (value: string) => void;
  onFillTestCard: () => void;
}

/**
 * The test-mode card form. `autoComplete="off"` (and no `cc-*` hints) keeps browsers from
 * offering saved real cards; only allowlisted test numbers pass validation anyway.
 * @param props - Card values, errors, the detected brand and handlers.
 * @returns The card fields.
 */
function CardFields({ card, errors, brand, onChange, onFillTestCard }: CardFieldsProps) {
  return (
    <FieldGrid>
      <p className="flex flex-wrap items-center justify-between gap-x-4 rounded-[3px] bg-[#fff4d6] px-3.5 py-1.5 text-(length:--co-small) leading-[1.5] text-[#6b4c00] @min-[280px]:col-span-2">
        <span>
          Test card <span className="font-medium tabular-nums">{formatCardNumber(PRIMARY_TEST_CARD.number)}</span>
        </span>
        <button
          type="button"
          onClick={onFillTestCard}
          className="py-1 font-medium underline decoration-[#6b4c00]/40 underline-offset-[3px] transition-colors hover:decoration-[#6b4c00] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6b4c00]"
        >
          Use test card
        </button>
      </p>
      <TextField
        id="card-number"
        label="Card number"
        autoComplete="off"
        inputMode="numeric"
        placeholder="1234 1234 1234 1234"
        value={card.number}
        onValueChange={(value) => onChange("number")(formatCardNumber(value))}
        error={errors.number}
        trailing={brand === "unknown" ? undefined : <PaymentLogo id={brand} className="h-4" />}
        className="@min-[280px]:col-span-2"
      />
      <TextField
        id="card-expiry"
        label="Expiry date"
        autoComplete="off"
        inputMode="numeric"
        placeholder="MM / YY"
        value={card.expiry}
        onValueChange={(value) => onChange("expiry")(formatExpiry(value))}
        error={errors.expiry}
      />
      <TextField
        id="card-cvc"
        label="Security code"
        autoComplete="off"
        inputMode="numeric"
        placeholder="CVC"
        maxLength={4}
        value={card.cvc}
        onValueChange={(value) => onChange("cvc")(value.replace(/\D/g, ""))}
        error={errors.cvc}
      />
      <TextField
        id="card-name"
        label="Name on card"
        autoComplete="off"
        value={card.name}
        onValueChange={onChange("name")}
        error={errors.name}
        className="@min-[280px]:col-span-2"
      />
    </FieldGrid>
  );
}

/**
 * Shown when the bag is empty (or every item in it has been unpublished).
 * @returns The empty state.
 */
function EmptyBag() {
  return (
    <div className="mx-auto flex max-w-[400px] flex-col items-center py-16 text-center">
      <p className="text-[24px] leading-[1.2] font-medium tracking-[-0.02em]">Your bag is empty</p>
      <p className="mt-3 text-(length:--co-text) leading-[1.6] text-soft">
        Open a look, choose a piece and tap your size. It will be waiting for you here.
      </p>
      <Link
        href="/"
        className="mt-8 inline-flex h-[52px] items-center rounded-[3px] bg-ink px-8 text-[13.5px] font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        Back to the lookbook
      </Link>
    </div>
  );
}
