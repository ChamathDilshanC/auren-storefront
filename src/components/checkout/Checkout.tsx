"use client";

/**
 * @file Checkout.tsx
 * @description The checkout page: delivery or store pickup, contact and address, payment
 * (test-mode card, cash on delivery, pay at pickup; buy-now-pay-later providers and wallets
 * shown with their logos as under development) and the order summary. On desktop everything
 * fits one screen in three columns with the pay button in the summary, roomy on tall screens
 * and `compact:` on short ones; phones get a fixed pay bar. Confirming saves the order with the
 * store, clears the bag and shows the confirmation with a printed receipt; a refusal (sold out,
 * price changed, drop over) says what to do and reloads the catalog. Payment is in test mode.
 * Card details stay in component state: never sent, stored or logged.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useMemo, useRef, useState } from "react";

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
  firstInvalidField,
  validateCheckout,
} from "@/lib/checkout/validation";
import { parseStoredBag, setLineQty } from "@/lib/lookbook/bag";
import { STORAGE_KEYS } from "@/lib/lookbook/constants";
import { formatUsdIn, resolveCurrency } from "@/lib/lookbook/money";
import { notify, notifyProgress, notifyUnderDevelopment } from "@/lib/notify";
import { useNow } from "@/lib/use-now";
import { useStoredValue, writeStoredValue } from "@/lib/use-stored-value";

import { ChoiceCard, Section, SelectField, TextField } from "./checkout-fields";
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

const BRAND_LABEL = { visa: "Visa", mastercard: "Mastercard", amex: "Amex", unknown: "" } as const;
const PAYMENT_ICON: Record<PaymentId, typeof CardIcon> = { card: CardIcon, cod: CashIcon, pickup: StoreIcon };
/** The pay buttons live outside the form (summary, phone bar) and submit it through `form`. */
const FORM_ID = "checkout-form";
/** Logo heights that give the upcoming providers a similar visual weight in their tiles. */
const UPCOMING_LOGO_SIZE: Record<UpcomingMethodId, string> = {
  koko: "h-6 compact:h-5",
  mintpay: "h-[18px] compact:h-4",
  payzy: "h-6 compact:h-5",
  "apple-pay": "h-7 compact:h-6",
  "google-pay": "h-6 compact:h-5",
  paypal: "h-5 compact:h-[18px]",
};
/**
 * The header and page share one centred column: up to 1440 px wide, so wide screens keep
 * space on both sides, with the page's side padding below that.
 */
const PAGE_COLUMN = "mx-auto w-full max-w-[1440px] px-[var(--pad)] min-[1280px]:px-12";
/** The reassurance line under the submit button, per payment method. */
const PAYMENT_NOTE: Record<PaymentId, string> = {
  card: "Card details never leave this browser tab.",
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
 * The checkout. Reads the bag and currency the lookbook stored (client only), validates on
 * submit and then live, and focuses the first invalid field.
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
  // Null until the first submit; afterwards errors follow every edit.
  const [errors, setErrors] = useState<CheckoutErrors | null>(null);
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
  const shown = errors ?? NO_ERRORS;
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
    <div ref={scrollRef} className="fixed inset-0 flex flex-col overflow-y-auto overscroll-contain bg-white text-ink">
      <header className="sticky top-0 z-20 shrink-0 border-b border-line bg-white/90 backdrop-blur-md">
        <div className={`${PAGE_COLUMN} grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 compact:h-14`}>
          <Link
            href="/"
            aria-label={`Back to the ${settings.store_name} lookbook`}
            className="-my-2 inline-flex items-center gap-2 justify-self-start py-2 pr-2 text-[13px] font-semibold tracking-[0.02em] transition-colors hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <ArrowLeftIcon className="size-4" />
            {settings.store_name}
          </Link>
          <Title className="text-[11.5px] font-medium tracking-[0.22em] uppercase">Checkout</Title>
          <span
            title="Payments run in test mode: no money is taken."
            className="inline-flex items-center gap-1.5 justify-self-end rounded-full border border-black/15 px-2.5 py-1 text-[11px] font-medium tracking-[0.04em]"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e0a100]" />
            Test mode
          </span>
        </div>
      </header>

      {/* From 1100 px the page fills the height left under the header and centres in it, so
          tall screens frame it with even space instead of leaving a gap below. */}
      <main
        className={`${PAGE_COLUMN} pt-6 pb-28 min-[900px]:pt-10 min-[900px]:pb-12 min-[1100px]:flex min-[1100px]:flex-1 min-[1100px]:flex-col min-[1100px]:justify-center compact:py-4`}
      >
        {placed ? (
          <OrderConfirmation order={placed} storeName={settings.store_name} />
        ) : ready && lines.length === 0 ? (
          <EmptyBag />
        ) : (
          // Desktop (from 1100 px): details, payment and summary side by side with the pay button
          // in the summary, fitting one screen (roomy when the screen is tall, `compact:` when it
          // is short). Tablets: the form scrolls beside a sticky summary that holds the pay button.
          // Phones: one column and a fixed pay bar.
          <div className="grid grid-cols-1 items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_340px] min-[900px]:gap-10 min-[1100px]:grid-cols-[minmax(0,1fr)_360px] min-[1280px]:grid-cols-[minmax(0,1fr)_380px] min-[1280px]:gap-14 compact:gap-8">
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
                <div className="flex flex-col gap-3">
                  {failure && <OrderFailure message={failure} />}
                  <PayButton label={submitLabel} total={total} placing={placing} disabled={placing || !ready} />
                  <p className="flex items-start gap-2 text-[12px] leading-[1.5] text-soft compact:text-[11.5px]">
                    <LockIcon className="mt-px size-3.5 shrink-0" />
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
              aria-busy={placing}
              className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-10 min-[900px]:order-1 min-[1100px]:grid-cols-2 min-[1280px]:gap-x-14 compact:gap-x-8 compact:gap-y-7"
            >
              {/* Each column is a size container: two-up rows follow the column's own width. The
                  delivery and payment options stack as a list, and pair up only on tablets and
                  on short desktop screens, where height is scarce. */}
              <div className="@container flex min-w-0 flex-col gap-9 compact:gap-6">
                <Section id="fulfilment" step={1} title="Delivery">
                  <fieldset>
                    <legend className="sr-only">Delivery method</legend>
                    <div className="grid gap-3 min-[900px]:max-[1099px]:grid-cols-2 compact:gap-2.5 compact:@min-[340px]:grid-cols-2">
                      <ChoiceCard
                        name="fulfilment"
                        value="delivery"
                        checked={form.fulfilment === "delivery"}
                        onSelect={setFulfilment}
                        icon={<TruckIcon className="size-4" />}
                        title="Delivery"
                        description={settings.shipping_note || "Tracked delivery to your door."}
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
                      <ChoiceCard
                        name="fulfilment"
                        value="pickup"
                        checked={form.fulfilment === "pickup"}
                        onSelect={setFulfilment}
                        icon={<StoreIcon className="size-4" />}
                        title="Store pickup"
                        description={`Collect from the ${settings.store_name} store. We will contact you when it is ready.`}
                        aside="Free"
                      />
                    </div>
                  </fieldset>
                </Section>

                <Section
                  id="contact"
                  step={2}
                  title={form.fulfilment === "delivery" ? "Contact and address" : "Contact"}
                >
                  <div className="grid gap-4 @min-[280px]:grid-cols-2 compact:gap-3">
                    <TextField
                      id="contact-fullName"
                      label="Full name"
                      autoComplete="name"
                      value={form.contact.fullName}
                      onValueChange={setContact("fullName")}
                      error={shown.contact.fullName}
                      className="@min-[280px]:col-span-2"
                    />
                    <TextField
                      id="contact-email"
                      label="Email"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      value={form.contact.email}
                      onValueChange={setContact("email")}
                      error={shown.contact.email}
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
                    />
                    {form.fulfilment === "delivery" && (
                      <>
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
                          label="Apartment, suite"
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
                      </>
                    )}
                  </div>
                </Section>
              </div>

              <div className="@container flex min-w-0 flex-col gap-9 compact:gap-6">
                <Section
                  id="payment"
                  step={3}
                  title="Payment"
                  aside={
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-soft">
                      <LockIcon className="size-3.5" />
                      Nothing is charged
                    </span>
                  }
                >
                  <fieldset>
                    <legend className="sr-only">Payment method</legend>
                    <div className="grid gap-3 min-[900px]:max-[1099px]:grid-cols-2 compact:gap-2.5 compact:@min-[340px]:grid-cols-2">
                      {paymentOptionsFor(form.fulfilment).map((option) => {
                        const Icon = PAYMENT_ICON[option.id];
                        return (
                          <ChoiceCard
                            key={option.id}
                            name="payment"
                            value={option.id}
                            checked={form.payment === option.id}
                            onSelect={(value) => update({ ...form, payment: value as PaymentId })}
                            icon={<Icon className="size-4" />}
                            title={option.label}
                            description={option.id === "card" ? <CardNetworks /> : option.description}
                            aside={
                              option.id === "card" ? (
                                <span className="rounded-full bg-[#fff4d6] px-2 py-0.5 text-[10px] font-medium tracking-[0.06em] text-[#7a5600] uppercase">
                                  Test
                                </span>
                              ) : undefined
                            }
                          />
                        );
                      })}
                    </div>
                  </fieldset>

                  {form.payment === "card" ? (
                    <CardFields
                      card={form.card}
                      errors={shown.card}
                      brand={brand}
                      onChange={setCard}
                      onFillTestCard={fillTestCard}
                    />
                  ) : (
                    <p className="flex items-start gap-2.5 rounded-[3px] bg-paper px-4 py-3.5 text-[13px] leading-[1.5] text-soft compact:px-3.5 compact:py-3 compact:text-[12.5px]">
                      {form.payment === "cod" ? (
                        <CashIcon className="mt-px size-4 shrink-0 text-ink" />
                      ) : (
                        <StoreIcon className="mt-px size-4 shrink-0 text-ink" />
                      )}
                      <span>
                        Pay{" "}
                        <span className="font-medium text-ink tabular-nums">{total ?? "the total"}</span>
                        {form.payment === "cod"
                          ? " in cash when the courier delivers your order."
                          : " in cash or by card when you collect your order."}
                      </span>
                    </p>
                  )}

                  <UpcomingMethods />
                  {/* Phones have no pay button in the summary to carry this note. */}
                  <p className="text-[12px] leading-[1.5] text-soft min-[900px]:hidden">{PRIVACY_NOTE}</p>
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
          className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2 border-t border-line bg-white/95 px-[var(--pad)] py-2 backdrop-blur-md min-[900px]:hidden"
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
    <p role="alert" className="rounded-[2px] bg-[#fdf0ef] px-3.5 py-2.5 text-[12.5px] leading-[1.45] text-error">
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
      className="inline-flex h-12 w-full items-center justify-between gap-6 rounded-[2px] bg-ink px-5 text-[14px] font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:bg-[#3a3a3a] min-[900px]:h-14 compact:h-12 compact:text-[13.5px]"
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
 * The card networks accepted in test mode, as logos.
 * @returns The logo row.
 */
function CardNetworks() {
  return (
    <span className="inline-flex items-center gap-1.5 align-middle">
      <span className="sr-only">Visa, Mastercard or American Express</span>
      <PaymentLogo id="visa" className="h-2.5" />
      <PaymentLogo id="mastercard" className="h-3.5" />
      <PaymentLogo id="amex" className="h-3.5" />
    </span>
  );
}

/**
 * Buy-now-pay-later providers and wallets, shown with their logos. They are not built yet:
 * each tile is `aria-disabled` and only explains that with a toast.
 * @returns The logo grid.
 */
function UpcomingMethods() {
  return (
    <div className="mt-2 compact:mt-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] tracking-[0.16em] text-soft uppercase">More ways to pay</p>
        <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-medium tracking-[0.08em] whitespace-nowrap text-soft uppercase">
          Under development
        </span>
      </div>
      <ul className="mt-2.5 grid grid-cols-3 gap-2.5 compact:mt-2 compact:gap-2">
        {UPCOMING_METHODS.map((method) => (
          <li key={method.id}>
            <button
              type="button"
              aria-disabled="true"
              aria-label={`${method.label}, ${UPCOMING_KIND_LABEL[method.kind].toLowerCase()}: under development`}
              title={`${method.label}: under development`}
              onClick={() => notifyUnderDevelopment(method.label)}
              className="grid h-12 w-full place-items-center rounded-[3px] border border-dashed border-black/20 bg-white px-2 transition-colors duration-200 hover:border-black/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink compact:h-10"
            >
              <PaymentLogo id={method.id} className={UPCOMING_LOGO_SIZE[method.id]} />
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
    <div className="grid gap-4 rounded-[3px] border border-black/15 p-4 @min-[280px]:grid-cols-2 compact:gap-3 compact:p-3">
      <p className="rounded-[2px] bg-[#fff8e6] px-3.5 py-2.5 text-[12px] leading-[1.45] text-[#6b4c00] @min-[280px]:col-span-2 compact:px-3 compact:py-2 compact:text-[11.5px]">
        Test card <span className="font-medium tabular-nums">{formatCardNumber(PRIMARY_TEST_CARD.number)}</span> · any
        future date · any CVC
      </p>
      <TextField
        id="card-number"
        label="Card number"
        labelAside={
          <button
            type="button"
            onClick={onFillTestCard}
            className="-my-1.5 py-1.5 text-[11.5px] font-medium text-[#7a5600] underline decoration-[#7a5600]/40 underline-offset-2 transition-colors hover:decoration-[#7a5600] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7a5600]"
          >
            Use test card
          </button>
        }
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
    </div>
  );
}

/**
 * Shown when the bag is empty (or every item in it has been unpublished).
 * @returns The empty state.
 */
function EmptyBag() {
  return (
    <div className="flex flex-col items-start gap-5 rounded-[3px] bg-paper px-6 py-10 min-[640px]:px-10">
      <p className="text-[17px] font-medium">Your bag is empty.</p>
      <p className="max-w-[420px] text-[13.5px] leading-[1.55] text-soft">
        Hover a hotspot in the lookbook and tap a size to add a piece, then come back to check out.
      </p>
      <Link
        href="/"
        className="inline-flex h-[52px] items-center rounded-[2px] bg-ink px-8 text-[13.5px] font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        Back to the lookbook
      </Link>
    </div>
  );
}
