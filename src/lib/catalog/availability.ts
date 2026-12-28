/**
 * @file availability.ts
 * @description Pure rules for what can be bought: the state of a timed drop, units left per
 * size, how many units an order may hold, and what is wrong with a bag line. The API checks the
 * same rules when an order is placed; these only keep shoppers from reaching a refusal.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/catalog
 */

import type { Drop, Product } from "./types";

/** Largest quantity of one product and size in an order (the API's limit). */
export const MAX_LINE_QTY = 10;
/** From this many units down, shoppers are told how many are left. */
export const LOW_STOCK_UNITS = 3;
/** Category whose sizes are EU shoe numbers. */
export const FOOTWEAR = "footwear";
/** The label of products that come in a single size. */
const ONE_SIZE = "One size";

/**
 * Whether a product can be bought now: `open`, not released yet (`upcoming`), past its drop
 * (`ended`), or out of stock in every size (`sold-out`).
 */
export type SaleState = "open" | "upcoming" | "ended" | "sold-out";

/** A product's sale state at a moment. */
export interface Sale {
  state: SaleState;
  /** The drop that releases the product, when it is known. */
  drop: Drop | null;
  /** When the state changes by itself (epoch ms): the drop's start or end. */
  changesAt: number | null;
}

/** The product fields these rules read. */
export type Sellable = Pick<Product, "sizes" | "stock" | "drop_id">;

/** A quantity of one product and size, as the bag stores it. */
export interface Line {
  productId: string;
  size: string;
  qty: number;
}

/** Drops by id. */
export type DropIndex = ReadonlyMap<string, Drop>;

/**
 * Indexes drops by id.
 * @param drops - The catalog's drops.
 * @returns Drop id → drop.
 */
export function indexDrops(drops: readonly Drop[]): DropIndex {
  return new Map(drops.map((drop) => [drop.id, drop]));
}

/**
 * Units of a size that can still be bought.
 * @param product - The product.
 * @param size - One of its sizes.
 * @returns The units, or null when stock is not limited.
 */
export function unitsLeft(product: Pick<Product, "stock">, size: string): number | null {
  return product.stock ? (product.stock[size] ?? 0) : null;
}

/**
 * Works out whether a product can be bought.
 * @param product - The product.
 * @param drops - Drops by id.
 * @param now - The current time (epoch ms).
 * @returns The state, its drop and when it changes by itself.
 */
export function saleOf(product: Sellable, drops: DropIndex, now: number): Sale {
  const drop = product.drop_id ? (drops.get(product.drop_id) ?? null) : null;
  // The API publishes no drops when it cannot read them, and refuses these products too.
  if (product.drop_id && !drop) return { state: "ended", drop: null, changesAt: null };
  if (drop) {
    const start = Date.parse(drop.starts_at);
    if (now < start) return { state: "upcoming", drop, changesAt: start };
    if (drop.ends_at !== null && now >= Date.parse(drop.ends_at)) return { state: "ended", drop, changesAt: null };
  }
  if (product.sizes.every((size) => unitsLeft(product, size) === 0)) {
    return { state: "sold-out", drop, changesAt: null };
  }
  return { state: "open", drop, changesAt: drop?.ends_at ? Date.parse(drop.ends_at) : null };
}

/** Why a line cannot hold more units. */
export type LimitReason = "upcoming" | "ended" | "sold-out" | "stock" | "drop-limit" | "line-limit";

/** The most units a line may hold, and what sets that limit. */
export interface LineLimit {
  max: number;
  reason: LimitReason;
}

/**
 * The most units of a size an order may hold.
 * @param product - The product.
 * @param size - The size.
 * @param otherUnits - Units of the same product in the order's other sizes; a drop's limit counts them all.
 * @param drops - Drops by id.
 * @param now - The current time (epoch ms).
 * @returns The limit; `max` is 0 when the size cannot be bought.
 */
export function lineLimit(
  product: Sellable,
  size: string,
  otherUnits: number,
  drops: DropIndex,
  now: number,
): LineLimit {
  const { state, drop } = saleOf(product, drops, now);
  if (state !== "open") return { max: 0, reason: state };
  const left = unitsLeft(product, size);
  if (left === 0) return { max: 0, reason: "sold-out" };
  let limit: LineLimit = { max: MAX_LINE_QTY, reason: "line-limit" };
  if (left !== null && left < limit.max) limit = { max: left, reason: "stock" };
  if (drop?.max_per_order != null) {
    const allowed = Math.max(0, drop.max_per_order - otherUnits);
    if (allowed < limit.max) limit = { max: allowed, reason: "drop-limit" };
  }
  return limit;
}

/** Units of a product across the lines, leaving out one size. */
function unitsInOtherSizes(lines: readonly Line[], productId: string, size: string): number {
  return lines.reduce((sum, line) => sum + (line.productId === productId && line.size !== size ? line.qty : 0), 0);
}

/**
 * The most units a bag may hold of one product and size, given its other lines.
 * @param lines - The bag.
 * @param product - The product.
 * @param size - The size.
 * @param drops - Drops by id.
 * @param now - The current time (epoch ms).
 * @returns The limit.
 */
export function bagLimit(
  lines: readonly Line[],
  product: Sellable & Pick<Product, "id">,
  size: string,
  drops: DropIndex,
  now: number,
): LineLimit {
  return lineLimit(product, size, unitsInOtherSizes(lines, product.id, size), drops, now);
}

/** A bag line that cannot be ordered as it is. */
export interface LineIssue {
  /** The quantity that can be ordered; 0 means the line has to go. */
  max: number;
  /** Short explanation shown on the line. */
  message: string;
}

/** Identifies a line in maps and keys. */
export const lineKey = (line: Pick<Line, "productId" | "size">): string => `${line.productId}:${line.size}`;

/**
 * Finds the lines that cannot be ordered as they are. A drop's per-order limit is spent in
 * line order, so the line that goes over it is the one reported.
 * @param lines - The bag, already matched to the catalog.
 * @param products - Products by id.
 * @param drops - Drops by id.
 * @param now - The current time (epoch ms).
 * @returns Line key (see {@link lineKey}) → issue; empty when everything can be ordered.
 */
export function findLineIssues(
  lines: readonly Line[],
  products: ReadonlyMap<string, Sellable>,
  drops: DropIndex,
  now: number,
): Map<string, LineIssue> {
  const issues = new Map<string, LineIssue>();
  const accepted = new Map<string, number>();
  for (const line of lines) {
    const product = products.get(line.productId);
    if (!product) continue;
    const before = accepted.get(line.productId) ?? 0;
    const limit = lineLimit(product, line.size, before, drops, now);
    accepted.set(line.productId, before + Math.min(line.qty, limit.max));
    if (line.qty > limit.max) {
      issues.set(lineKey(line), { max: limit.max, message: limitMessage(limit, line.size, before) });
    }
  }
  return issues;
}

/**
 * Explains a limit in a few words.
 * @param limit - The limit.
 * @param size - The size it applies to.
 * @param otherUnits - Units of the same product in other sizes, already counted.
 * @returns For example "Only 2 left in M" or "Limit 1 per order".
 */
export function limitMessage(limit: LineLimit, size: string, otherUnits = 0): string {
  const inSize = size === ONE_SIZE ? "" : ` in ${size}`;
  switch (limit.reason) {
    case "upcoming":
      return "Not released yet";
    case "ended":
      return "No longer on sale";
    case "sold-out":
      return `Sold out${inSize}`;
    case "stock":
      return `Only ${limit.max} left${inSize}`;
    case "drop-limit":
      return `Limit ${limit.max + otherUnits} per order`;
    case "line-limit":
      return `Limit ${limit.max} per size`;
  }
}

/**
 * Chooses the size that "add the whole look" uses: the preferred letter, or the closest one in
 * stock (the larger of two equally close). Shoe sizes are never guessed.
 * @param product - The product.
 * @param preferred - Preferred letter size.
 * @returns A size in stock, or null when the shopper has to choose or nothing is left.
 */
export function defaultSize(
  product: Pick<Product, "category" | "sizes" | "stock">,
  preferred: string,
): string | null {
  if (product.category === FOOTWEAR) return null;
  const target = Math.max(0, product.sizes.indexOf(preferred));
  let best: string | null = null;
  let bestDistance = Infinity;
  product.sizes.forEach((size, i) => {
    const distance = Math.abs(i - target);
    // Sizes run small to large, so `<=` lets the larger of two equally close sizes win.
    if (unitsLeft(product, size) !== 0 && distance <= bestDistance) {
      best = size;
      bestDistance = distance;
    }
  });
  return best;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * Formats the time left until a drop opens or closes: seconds only matter on the last day.
 * @param ms - Milliseconds left; negative counts as zero.
 * @returns "2d 04h 12m" from a day up, otherwise "04:12:33".
 */
export function formatCountdown(ms: number): string {
  // Rounding up keeps "00:00:00" for the moment the drop really changes.
  const left = Math.ceil(Math.max(0, ms) / SECOND) * SECOND;
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor((left % DAY) / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  if (left >= DAY) return `${Math.floor(left / DAY)}d ${pad(hours)}h ${pad(minutes)}m`;
  return `${pad(hours)}:${pad(minutes)}:${pad(Math.floor((left % MINUTE) / SECOND))}`;
}

/**
 * The line shoppers see for a product or drop that is not simply on sale.
 * @param sale - The sale state.
 * @param now - The current time (epoch ms).
 * @returns For example "Drops in 04:12:33", "Ends in 1d 02h 10m", "Sold out", or null when
 *   there is nothing to say.
 */
export function saleLabel(sale: Sale, now: number): string | null {
  if (sale.state === "sold-out") return "Sold out";
  if (sale.state === "ended") return sale.drop ? "Drop ended" : "Not on sale";
  if (sale.changesAt === null) return null;
  const left = formatCountdown(sale.changesAt - now);
  return sale.state === "upcoming" ? `Drops in ${left}` : `Ends in ${left}`;
}

/**
 * The sale state in words that stay true without a running clock.
 * @param sale - The sale state.
 * @returns For example "Coming soon" or "Limited drop", or null for an ordinary product on sale.
 */
export function saleNote(sale: Sale): string | null {
  if (sale.state === "upcoming") return "Coming soon";
  if (sale.state === "open") return sale.drop ? "Limited drop" : null;
  return sale.state === "sold-out" ? "Sold out" : sale.drop ? "Drop ended" : "Not on sale";
}
