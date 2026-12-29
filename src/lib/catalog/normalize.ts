/**
 * @file normalize.ts
 * @description Validates untrusted catalog JSON at the API boundary and normalises it into the
 * storefront's `Catalog` shape (published content only, display order, active currencies, a
 * default currency that is always one of them). Payloads from before stock and drops existed
 * stay valid: their products are untracked and always on sale.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import type {
  Catalog,
  Currency,
  Drop,
  ExchangeRates,
  Look,
  Product,
  ShoeSize,
  StoreSettings,
  TagSide,
} from "./types";

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null;
const isFiniteNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every(isString);
const byOrder = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;

/** Currency every stored price is in; also the default for payloads without one. */
const BASE_CODE = "USD";
const CURRENCY_CODE = /^[A-Z]{3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Category of a product whose payload has none (the database default). */
const DEFAULT_CATEGORY = "tops";

const isTimestamp = (value: unknown): value is string => isString(value) && Number.isFinite(Date.parse(value));

function parseSettings(raw: unknown): StoreSettings | null {
  if (!isObject(raw)) return null;
  const { store_name, free_shipping_threshold_usd, shipping_fee_usd, shipping_note } = raw;
  if (!isString(store_name) || !isFiniteNumber(free_shipping_threshold_usd)) return null;
  if (!isFiniteNumber(shipping_fee_usd) || !isString(shipping_note)) return null;
  // Older API versions (and seeds) have no default currency or live-rate switch.
  const default_currency =
    isString(raw.default_currency) && CURRENCY_CODE.test(raw.default_currency) ? raw.default_currency : BASE_CODE;
  const live_exchange_rates = raw.live_exchange_rates !== false;
  return {
    store_name,
    free_shipping_threshold_usd,
    shipping_fee_usd,
    shipping_note,
    default_currency,
    live_exchange_rates,
  };
}

function parseExchangeRates(raw: unknown): ExchangeRates {
  if (!isObject(raw) || raw.source !== "live") return { source: "stored", as_of: null };
  return { source: "live", as_of: isString(raw.as_of) && DATE.test(raw.as_of) ? raw.as_of : null };
}

function parseCurrency(raw: unknown): Currency | null {
  if (!isObject(raw)) return null;
  const { code, symbol, rate, decimals, sort_order, is_active } = raw;
  if (!isString(code) || !isString(symbol) || !isFiniteNumber(rate) || rate <= 0) return null;
  if (!isFiniteNumber(decimals) || !isFiniteNumber(sort_order) || typeof is_active !== "boolean") return null;
  return { code, symbol, rate, decimals, sort_order, is_active };
}

/** Reads the units of each offered size; a size the payload leaves out has none. */
function parseStock(raw: unknown, sizes: readonly string[]): Record<string, number> | null {
  if (!isObject(raw)) return null;
  return Object.fromEntries(
    sizes.map((size) => {
      const units = raw[size];
      return [size, isFiniteNumber(units) ? Math.max(0, Math.floor(units)) : 0];
    }),
  );
}

function parseDrop(raw: unknown): Drop | null {
  if (!isObject(raw)) return null;
  const { id, name, note, starts_at, ends_at, max_per_order } = raw;
  if (!isString(id) || !isString(name) || !isTimestamp(starts_at)) return null;
  // An unreadable end would silently turn a closing drop into an open-ended one.
  if (ends_at !== null && ends_at !== undefined && !isTimestamp(ends_at)) return null;
  return {
    id,
    name,
    note: isString(note) ? note : "",
    starts_at,
    ends_at: ends_at ?? null,
    max_per_order: isFiniteNumber(max_per_order) && max_per_order >= 1 ? Math.floor(max_per_order) : null,
  };
}

function parseShoeSizes(guide: unknown): ShoeSize[] {
  if (!isObject(guide) || !Array.isArray(guide.footwear)) return [];
  return guide.footwear.flatMap((row: unknown) => {
    if (!isObject(row) || !isString(row.eu)) return [];
    const { eu, uk, us_men, us_women, foot_cm } = row;
    if (!isFiniteNumber(uk) || !isFiniteNumber(us_men) || !isFiniteNumber(us_women) || !isFiniteNumber(foot_cm)) {
      return [];
    }
    return [{ eu, uk, us_men, us_women, foot_cm }];
  });
}

function parseProduct(raw: unknown, lookId: string): Product | null {
  if (!isObject(raw)) return null;
  const numbers = ["sort_order", "price_usd", "hotspot_x", "hotspot_y", "crop_zoom"] as const;
  const strings = ["id", "code", "title", "colour_name", "description", "composition", "fit_care"] as const;
  if (!numbers.every((key) => isFiniteNumber(raw[key]))) return null;
  if (!strings.every((key) => isString(raw[key]))) return null;
  if (!isStringArray(raw.swatches) || !isStringArray(raw.sizes) || raw.sizes.length === 0) return null;
  const side: TagSide = raw.tag_side === "right" ? "right" : "left";
  return {
    id: raw.id as string,
    look_id: isString(raw.look_id) ? raw.look_id : lookId,
    sort_order: raw.sort_order as number,
    code: raw.code as string,
    title: raw.title as string,
    price_usd: raw.price_usd as number,
    hotspot_x: raw.hotspot_x as number,
    hotspot_y: raw.hotspot_y as number,
    tag_side: side,
    colour_name: raw.colour_name as string,
    swatches: raw.swatches,
    crop_zoom: raw.crop_zoom as number,
    description: raw.description as string,
    composition: raw.composition as string,
    fit_care: raw.fit_care as string,
    category: isString(raw.category) ? raw.category : DEFAULT_CATEGORY,
    sizes: raw.sizes,
    track_stock: raw.track_stock === true,
    stock: raw.track_stock === true ? parseStock(raw.stock, raw.sizes) : null,
    drop_id: isString(raw.drop_id) ? raw.drop_id : null,
    is_published: raw.is_published !== false,
  };
}

function parseLook(raw: unknown): Look | null {
  if (!isObject(raw)) return null;
  const numbers = ["sort_order", "image_width", "image_height", "box_x0", "box_y0", "box_x1", "box_y1"] as const;
  const strings = ["id", "slug", "collab_primary", "collab_partner", "season", "image_url", "size_range"] as const;
  if (!numbers.every((key) => isFiniteNumber(raw[key]))) return null;
  if (!strings.every((key) => isString(raw[key]))) return null;
  if (!Array.isArray(raw.products)) return null;
  const id = raw.id as string;
  const products = raw.products
    .map((item) => parseProduct(item, id))
    .filter((product): product is Product => product !== null && product.is_published)
    .sort(byOrder);
  return {
    id,
    slug: raw.slug as string,
    sort_order: raw.sort_order as number,
    collab_primary: raw.collab_primary as string,
    collab_partner: raw.collab_partner as string,
    season: raw.season as string,
    image_url: raw.image_url as string,
    image_width: raw.image_width as number,
    image_height: raw.image_height as number,
    box_x0: raw.box_x0 as number,
    box_y0: raw.box_y0 as number,
    box_x1: raw.box_x1 as number,
    box_y1: raw.box_y1 as number,
    size_range: raw.size_range as string,
    is_published: raw.is_published !== false,
    products,
  };
}

/**
 * Validates and normalises catalog JSON. Malformed looks, products or currencies are dropped
 * individually; the whole payload is rejected only when the settings or the lists are missing
 * or when no published look remains (the lookbook needs at least one slide). A default
 * currency that is missing or not active becomes USD; `exchange_rates` defaults to stored,
 * `drops` and `shoe_sizes` to empty.
 * @param raw - Parsed JSON from the API or the bundled seed.
 * @returns The normalised catalog, or `null` when the payload is unusable.
 */
export function normalizeCatalog(raw: unknown): Catalog | null {
  if (!isObject(raw) || !Array.isArray(raw.currencies) || !Array.isArray(raw.looks)) return null;
  const settings = parseSettings(raw.settings);
  if (!settings) return null;
  const currencies = raw.currencies
    .map(parseCurrency)
    .filter((currency): currency is Currency => currency !== null && currency.is_active)
    .sort(byOrder);
  const looks = raw.looks
    .map(parseLook)
    .filter((look): look is Look => look !== null && look.is_published)
    .sort(byOrder);
  if (looks.length === 0) return null;
  // The default must be selectable; otherwise shoppers start in the base currency.
  const defaultCurrency = currencies.some((currency) => currency.code === settings.default_currency)
    ? settings.default_currency
    : BASE_CODE;
  return {
    settings: { ...settings, default_currency: defaultCurrency },
    currencies,
    looks,
    drops: Array.isArray(raw.drops) ? raw.drops.map(parseDrop).filter((drop): drop is Drop => drop !== null) : [],
    shoe_sizes: parseShoeSizes(raw.size_guide),
    exchange_rates: parseExchangeRates(raw.exchange_rates),
  };
}
