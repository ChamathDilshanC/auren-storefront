/**
 * @file types.ts
 * @description Catalog types mirroring the AUREN API's `GET /v1/catalog` JSON (snake_case,
 * one-to-one with the database columns). Single source of truth for catalog shapes.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

/** Side of the hotspot dot on which the frosted tag is drawn. */
export type TagSide = "left" | "right";

/** Store-wide settings managed in the admin panel. */
export interface StoreSettings {
  store_name: string;
  free_shipping_threshold_usd: number;
  shipping_fee_usd: number;
  shipping_note: string;
  /** Currency shown to a shopper who has not picked one; always an active currency code. */
  default_currency: string;
  /** Whether the API replaces stored rates with live daily rates. */
  live_exchange_rates: boolean;
}

/** Where the catalog's currency rates came from (`as_of` is the live feed's date). */
export interface ExchangeRates {
  source: "live" | "stored";
  as_of: string | null;
}

/** A display currency; `rate` converts USD into it. */
export interface Currency {
  code: string;
  symbol: string;
  rate: number;
  decimals: number;
  sort_order: number;
  is_active: boolean;
}

/** A garment shown as a hotspot. Positions are fractions (0–1) of the look image. */
export interface Product {
  id: string;
  look_id: string;
  sort_order: number;
  code: string;
  title: string;
  price_usd: number;
  hotspot_x: number;
  hotspot_y: number;
  tag_side: TagSide;
  colour_name: string;
  swatches: string[];
  crop_zoom: number;
  description: string;
  composition: string;
  fit_care: string;
  /** Category key (`outerwear`, `footwear`, …); it decides how sizes are labelled. */
  category: string;
  sizes: string[];
  /** Whether the store counts units of this product. Untracked products never sell out. */
  track_stock: boolean;
  /** Units available per size, capped at the most one order may take; null when unlimited. */
  stock: Record<string, number> | null;
  /** The timed drop that releases this product, or null when it is always on sale. */
  drop_id: string | null;
  is_published: boolean;
}

/** A timed, limited release. Its products can be ordered only from `starts_at` to `ends_at`. */
export interface Drop {
  id: string;
  name: string;
  note: string;
  /** ISO timestamp. */
  starts_at: string;
  /** ISO timestamp, or null when the drop stays open until it sells out. */
  ends_at: string | null;
  /** Most units of each product per order, or null without a limit. */
  max_per_order: number | null;
}

/** One EU shoe size with its equivalents and the foot length it fits. */
export interface ShoeSize {
  eu: string;
  uk: number;
  us_men: number;
  us_women: number;
  foot_cm: number;
}

/** One lookbook slide. `box_*` is the subject bounding box as image fractions. */
export interface Look {
  id: string;
  slug: string;
  sort_order: number;
  collab_primary: string;
  collab_partner: string;
  season: string;
  image_url: string;
  image_width: number;
  image_height: number;
  box_x0: number;
  box_y0: number;
  box_x1: number;
  box_y1: number;
  size_range: string;
  is_published: boolean;
  products: Product[];
}

/** The public storefront catalog. */
export interface Catalog {
  settings: StoreSettings;
  currencies: Currency[];
  looks: Look[];
  drops: Drop[];
  /** EU → UK, US and foot length, for the quick view's size guide; empty when not supplied. */
  shoe_sizes: ShoeSize[];
  exchange_rates: ExchangeRates;
}
