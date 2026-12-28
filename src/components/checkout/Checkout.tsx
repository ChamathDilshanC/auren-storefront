"use client";

/**
 * @file Checkout.tsx
 * @description The checkout page (demo): delivery or store pickup, contact and address, payment
 * (test-mode card, cash on delivery, pay at pickup; buy-now-pay-later providers and wallets
 * listed as under development) and the order summary. Confirming runs a short simulated
 * payment, clears the bag and shows the confirmation with a printed receipt. Card details stay
 * in component state: they are never sent, stored or logged.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import Link from "next/link";
import { type FormEvent, useMemo, useRef, useState } from "react";

import type { Catalog } from "@/lib/catalog/types";
import {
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
  createOrderNumber,
  type Fulfilment,
  indexProducts,
  type PlacedOrder,
} from "@/lib/checkout/order";
import {
  type PaymentId,
  paymentOptionsFor,
  reconcilePayment,
  UPCOMING_KIND_LABEL,
  UPCOMING_METHODS,
  type UpcomingKind,
} from "@/lib/checkout/payment-methods";
import {
  type AddressInput,
  type CheckoutErrors,
  type CheckoutForm,
  type ContactInput,
  COUNTRIES,
  firstInvalidField,
  validateCheckout,
} from "@/lib/checkout/validation";
import { parseStoredBag } from "@/lib/lookbook/bag";
import { STORAGE_KEYS } from "@/lib/lookbook/constants";
import { formatUsdIn, resolveCurrency } from "@/lib/lookbook/money";
import { notify, notifyProgress, notifyUnderDevelopment } from "@/lib/notify";
import { useStoredValue, writeStoredValue } from "@/lib/use-stored-value";

import { ChoiceCard, Section, SelectField, TextField } from "./checkout-fields";
import {
  ArrowLeftIcon,
  CardIcon,
  CashIcon,
  InstalmentsIcon,
  LockIcon,
  StoreIcon,
  TruckIcon,
  WalletIcon,
} from "./checkout-icons";
import { OrderConfirmation } from "./OrderConfirmation";
import { OrderSummary, Placeholder } from "./OrderSummary";

/** How long the simulated payment takes, so the progress toast can be read. */
const PROCESSING_MS = 1400;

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
const UPCOMING_ICON: Record<UpcomingKind, typeof CardIcon> = { bnpl: InstalmentsIcon, wallet: WalletIcon };
/**
 * The header and page share one centred column: up to 1440 px wide, so wide screens keep
 * space on both sides, with the page's side padding below that.
 */
const PAGE_COLUMN = "mx-auto w-full max-w-[1440px] px-[var(--pad)] min-[1280px]:px-12";
/** The reassurance line under the submit button, per payment method. */
const PAYMENT_NOTE: Record<PaymentId, string> = {
  card: "Card details stay in this browser tab. They are never sent, saved or logged.",
  cod: "Nothing is paid online. You pay the courier in cash on delivery.",
  pickup: "Nothing is paid online. You pay at the store when you collect.",
};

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

  const products = useMemo(() => indexProducts(catalog.looks), [catalog.looks]);
  const lines = useMemo(
    () => buildOrderLines(parseStoredBag(storedBag ?? null, new Set(products.keys())), products),
    [storedBag, products],
  );
  const currency = resolveCurrency(catalog.currencies, storedCurrency ?? null, catalog.settings.default_currency);

  const [form, setForm] = useState<CheckoutForm>(INITIAL_FORM);
  // Null until the first submit; afterwards errors follow every edit.
  const [errors, setErrors] = useState<CheckoutErrors | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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

    const { address, contact } = form;
    const order: PlacedOrder = {
      number: createOrderNumber(),
      placedAt: new Date().toISOString(),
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

    setPlacing(true);
    const step = new Promise<void>((resolve) => window.setTimeout(resolve, PROCESSING_MS));
    await notifyProgress(step, {
      loading: form.payment === "card" ? "Processing test payment…" : "Placing your order…",
      success: "Order confirmed",
      error: "The order could not be placed",
      successDetail: `Order ${order.number}`,
    });
    writeStoredValue(STORAGE_KEYS.bag, "[]");
    // Card details are dropped as soon as the order is confirmed.
    setForm((current) => ({ ...current, card: EMPTY_CARD }));
    setPlaced(order);
    setPlacing(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }

  const submitLabel =
    form.payment === "card" ? "Pay now" : form.payment === "cod" ? "Place order" : "Reserve for pickup";

  return (
    <div ref={scrollRef} className="fixed inset-0 overflow-y-auto overscroll-contain bg-white text-ink">
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur-md">
        <div className={`${PAGE_COLUMN} flex h-16 items-center justify-between gap-4`}>
          <Link
            href="/"
            className="text-[13.5px] font-semibold tracking-[0.02em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            {settings.store_name}
          </Link>
          <span className="hidden text-[11px] tracking-[0.22em] text-soft uppercase min-[640px]:inline">
            Secure checkout
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-2.5 py-1 text-[11px] font-medium tracking-[0.04em]">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-[#e0a100]" />
            Test mode
          </span>
        </div>
      </header>

      <main className={`${PAGE_COLUMN} pt-8 pb-28 min-[900px]:pt-12`}>
        {placed ? (
          <OrderConfirmation order={placed} storeName={settings.store_name} />
        ) : (
          <>
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-[13px] text-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              <ArrowLeftIcon className="size-4" />
              Back to the lookbook
            </Link>
            <div className="mt-5 mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-3 min-[900px]:mb-12">
              <h1 className="text-[clamp(30px,4.2vw,48px)] leading-none font-medium tracking-[-0.04em]">Checkout</h1>
              <p className="max-w-[440px] text-[12.5px] leading-[1.55] text-soft">
                Demo store: no real payment is taken and nothing ships. Card payments accept test cards only.
              </p>
            </div>

            {ready && lines.length === 0 ? (
              <EmptyBag />
            ) : (
              <div className="grid grid-cols-1 items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_360px] min-[900px]:gap-12 min-[1100px]:grid-cols-[minmax(0,1fr)_400px] min-[1100px]:gap-20 min-[1280px]:grid-cols-[minmax(0,1fr)_440px] min-[1280px]:gap-24">
                <OrderSummary
                  className="min-[900px]:order-2"
                  lines={lines}
                  totals={totals}
                  fulfilment={form.fulfilment}
                  currency={currency}
                  currencies={catalog.currencies}
                  onCurrencyChange={(code) => writeStoredValue(STORAGE_KEYS.currency, code)}
                  exchangeRates={catalog.exchange_rates}
                  ready={ready}
                />

                {/* Two-up rows inside the form follow the form's own width (container queries):
                    beside the summary at 900–1099 px the column is too narrow for them. */}
                <form noValidate onSubmit={placeOrder} aria-busy={placing} className="@container min-w-0 min-[900px]:order-1">
                  <Section id="fulfilment" step={1} title="Delivery method">
                    <fieldset>
                      <legend className="sr-only">Delivery method</legend>
                      <div className="grid gap-3 @min-[480px]:grid-cols-2">
                        <ChoiceCard
                          name="fulfilment"
                          value="delivery"
                          checked={form.fulfilment === "delivery"}
                          onSelect={setFulfilment}
                          icon={<TruckIcon />}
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
                          icon={<StoreIcon />}
                          title="Store pickup"
                          description={`Collect from the ${settings.store_name} store. We will contact you when your order is ready.`}
                          aside="Free"
                        />
                      </div>
                    </fieldset>
                  </Section>

                  <Section
                    id="contact"
                    step={2}
                    title={form.fulfilment === "delivery" ? "Contact and shipping address" : "Contact details"}
                  >
                    <div className="grid gap-x-4 gap-y-5 @min-[480px]:grid-cols-2">
                      <TextField
                        id="contact-fullName"
                        label="Full name"
                        autoComplete="name"
                        value={form.contact.fullName}
                        onValueChange={setContact("fullName")}
                        error={shown.contact.fullName}
                        className="@min-[480px]:col-span-2"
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
                        hint="For the order confirmation."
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
                        hint={form.fulfilment === "delivery" ? "For the courier." : "To arrange your pickup."}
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
                            className="@min-[480px]:col-span-2"
                          />
                          <TextField
                            id="address-line2"
                            label="Apartment, suite or floor"
                            optional
                            autoComplete="address-line2"
                            value={form.address.line2}
                            onValueChange={setAddress("line2")}
                            error={shown.address.line2}
                            className="@min-[480px]:col-span-2"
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
                            className="@min-[480px]:col-span-2"
                          />
                        </>
                      )}
                    </div>
                  </Section>

                  <Section
                    id="payment"
                    step={3}
                    title="Payment"
                    aside={
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-soft">
                        <LockIcon className="size-4" />
                        Nothing is charged
                      </span>
                    }
                  >
                    <fieldset>
                      <legend className="sr-only">Payment method</legend>
                      <div className="flex flex-col gap-3">
                        {paymentOptionsFor(form.fulfilment).map((option) => {
                          const Icon = PAYMENT_ICON[option.id];
                          return (
                            <ChoiceCard
                              key={option.id}
                              name="payment"
                              value={option.id}
                              checked={form.payment === option.id}
                              onSelect={(value) => update({ ...form, payment: value as PaymentId })}
                              icon={<Icon />}
                              title={option.label}
                              description={option.description}
                              aside={
                                option.id === "card" ? (
                                  <span className="rounded-full bg-[#fff4d6] px-2 py-0.5 text-[10.5px] font-medium tracking-[0.06em] text-[#7a5600] uppercase">
                                    Test
                                  </span>
                                ) : undefined
                              }
                            >
                              {option.id === "card" ? (
                                <CardFields
                                  card={form.card}
                                  errors={shown.card}
                                  brandLabel={BRAND_LABEL[brand]}
                                  onChange={setCard}
                                  onFillTestCard={fillTestCard}
                                />
                              ) : null}
                            </ChoiceCard>
                          );
                        })}
                      </div>
                    </fieldset>

                    <div className="mt-7">
                      <p className="text-[11px] tracking-[0.16em] text-soft uppercase">More ways to pay</p>
                      <ul className="mt-3 grid grid-cols-2 gap-2.5 @min-[480px]:grid-cols-3">
                        {UPCOMING_METHODS.map((method) => {
                          const Icon = UPCOMING_ICON[method.kind];
                          return (
                            <li key={method.id}>
                              <button
                                type="button"
                                aria-disabled="true"
                                onClick={() => notifyUnderDevelopment(method.label)}
                                className="group flex h-full w-full flex-col items-start gap-3 rounded-[3px] border border-dashed border-black/20 bg-white px-3.5 py-3.5 text-left transition-colors duration-200 hover:border-black/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                              >
                                {/* Icon above the name until the form is 600 px wide; narrower tiles would wrap the caption. */}
                                <span className="flex flex-col items-start gap-2.5 @min-[600px]:flex-row @min-[600px]:items-center @min-[600px]:gap-3">
                                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-black/10 bg-paper text-ink/60 transition-colors duration-200 group-hover:text-ink">
                                    <Icon />
                                  </span>
                                  <span className="flex flex-col gap-0.5">
                                    <span className="text-[14px] font-semibold tracking-[-0.01em] text-ink/70">
                                      {method.label}
                                    </span>
                                    <span className="text-[11.5px] text-soft">{UPCOMING_KIND_LABEL[method.kind]}</span>
                                  </span>
                                </span>
                                <span className="rounded-full bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-medium tracking-[0.05em] whitespace-nowrap text-soft uppercase @min-[480px]:px-2 @min-[480px]:tracking-[0.08em]">
                                  Under development
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  </Section>

                  <div className="flex flex-col-reverse gap-4 border-t border-line pt-7 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-between">
                    <Link
                      href="/"
                      className="inline-flex h-[52px] items-center justify-center rounded-[2px] border border-black/15 px-6 text-[13.5px] font-medium transition-colors duration-200 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                      Back
                    </Link>
                    <button
                      type="submit"
                      disabled={placing || !ready}
                      className="inline-flex h-[52px] items-center justify-between gap-8 rounded-[2px] bg-ink px-6 text-[13.5px] font-medium text-white transition-colors duration-300 hover:bg-[#2a2a2a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:bg-[#3a3a3a] @min-[480px]:min-w-[300px]"
                    >
                      <span className="flex items-center gap-2.5">
                        {placing && (
                          <span
                            aria-hidden="true"
                            className="size-3.5 animate-spin rounded-full border-[1.5px] border-white/30 border-t-white"
                          />
                        )}
                        {placing ? "Processing…" : submitLabel}
                      </span>
                      <span className="tabular-nums">
                        {ready ? money(totals.totalUsd) : <Placeholder className="w-16 bg-white/20" />}
                      </span>
                    </button>
                  </div>
                  <p className="mt-4 flex items-start gap-2 text-[12px] leading-[1.5] text-soft">
                    <LockIcon className="mt-px size-4 shrink-0" />
                    {PAYMENT_NOTE[form.payment]}
                  </p>
                </form>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

/** Props of {@link CardFields}. */
interface CardFieldsProps {
  card: CardInput;
  errors: CheckoutErrors["card"];
  brandLabel: string;
  onChange: (key: keyof CardInput) => (value: string) => void;
  onFillTestCard: () => void;
}

/**
 * The test-mode card form. `autoComplete="off"` (and no `cc-*` hints) keeps browsers from
 * offering saved real cards; only allowlisted test numbers pass validation anyway.
 * @param props - Card values, errors, the detected brand and handlers.
 * @returns The card fields.
 */
function CardFields({ card, errors, brandLabel, onChange, onFillTestCard }: CardFieldsProps) {
  return (
    <div className="grid gap-x-4 gap-y-5 @min-[480px]:grid-cols-2">
      <div className="flex flex-col gap-3 rounded-[3px] bg-[#fff8e6] px-4 py-3 text-[12.5px] leading-[1.5] text-[#6b4c00] @min-[480px]:col-span-2 @min-[480px]:flex-row @min-[480px]:items-center @min-[480px]:justify-between">
        <p>
          Test mode: use <span className="font-medium tabular-nums">{formatCardNumber(PRIMARY_TEST_CARD.number)}</span>,
          any future date and any 3-digit code.
        </p>
        <button
          type="button"
          onClick={onFillTestCard}
          className="shrink-0 self-start rounded-[2px] border border-[#6b4c00]/30 px-3 py-1.5 text-[12px] font-medium transition-colors hover:bg-[#6b4c00]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6b4c00] @min-[480px]:self-auto"
        >
          Use test card
        </button>
      </div>
      <TextField
        id="card-name"
        label="Name on card"
        autoComplete="off"
        value={card.name}
        onValueChange={onChange("name")}
        error={errors.name}
        className="@min-[480px]:col-span-2"
      />
      <TextField
        id="card-number"
        label="Card number"
        autoComplete="off"
        inputMode="numeric"
        placeholder="1234 1234 1234 1234"
        value={card.number}
        onValueChange={(value) => onChange("number")(formatCardNumber(value))}
        error={errors.number}
        trailing={
          brandLabel ? (
            <span className="text-[10.5px] font-semibold tracking-[0.12em] text-soft uppercase">{brandLabel}</span>
          ) : undefined
        }
        className="@min-[480px]:col-span-2"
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
