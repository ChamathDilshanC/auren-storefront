/**
 * @file constants.ts
 * @description Every timing, easing and geometry value of the lookbook specification, in one
 * place so modules never carry unexplained magic numbers.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/lookbook
 */

/** Easing for slides, wipes and drawers. */
export const EASE = "cubic-bezier(.77,0,.18,1)";
/** Easing for reveals and glides. */
export const OUT = "cubic-bezier(.16,1,.3,1)";
/** Easing for things leaving. */
export const EXIT = "cubic-bezier(.7,0,.84,0)";
/** Easing of the fly-to-bag arc. */
export const FLY_EASE = "cubic-bezier(.5,0,.3,1)";

/** Signature slide transition duration (D). */
export const SLIDE_MS = 1150;
/** The incoming figure settles this much later than the wipe. */
export const SLIDE_FIGURE_EXTRA_MS = 150;
/** New hotspots start animating in at D minus this. */
export const HOTSPOTS_IN_BEFORE_END_MS = 380;
/** Incoming figure: horizontal offset (vw), start scale and blur. */
export const FIG_IN_OFFSET_VW = 16;
export const FIG_IN_SCALE = 1.06;
export const FIG_IN_BLUR_PX = 6;
/** Outgoing figure: horizontal offset (vw), end scale and blur. */
export const FIG_OUT_OFFSET_VW = 22;
export const FIG_OUT_SCALE = 0.94;
export const FIG_OUT_BLUR_PX = 4;

export const WORDMARK_OUT = { duration: 520, stagger: 18 } as const;
export const WORDMARK_IN = { duration: 900, stagger: 28, delay: 300 } as const;
export const WORDMARK_INTRO_STAGGER = 40;
/** Wordmark letters travel this far (percent of their own height) when rolling. */
export const WORDMARK_ROLL_PERCENT = 105;
/** Wordmark max width as a fraction of the viewport (normal / fullscreen). */
export const WORDMARK_FIT = 0.94;
export const WORDMARK_FIT_FULLSCREEN = 1.25;

export const INFO_OUT = { duration: 420, stagger: 55 } as const;
export const INFO_IN = { duration: 760 } as const;
export const COLLAB_OUT_MS = 450;
export const COLLAB_IN_MS = 600;

export const HOTSPOT_STAGGER = 140;
export const HOTSPOT_DOT = { duration: 620, delay: 0 } as const;
export const HOTSPOT_LEG = { duration: 500, delay: 180 } as const;
export const HOTSPOT_TAG = { duration: 800, delay: 320 } as const;
export const HOTSPOT_NAME = { duration: 900, delay: 380 } as const;
export const HOTSPOT_PRICE = { duration: 900, delay: 440 } as const;
export const HOTSPOT_GLIDE_PX = 14;
export const HOTSPOT_OUT_MS = 320;
/** Delay before a hovered tag closes after the pointer leaves (prevents flicker). */
export const TAG_CLOSE_DELAY_MS = 140;

/** Tag geometry: width, dot→tag offset and screen margin (desktop / phone). */
export const TAG_GEOMETRY = {
  desktop: { width: 186, offset: 40 },
  phone: { width: 150, offset: 24 },
  margin: 12,
} as const;

export const WHEEL_THRESHOLD = 18;
export const WHEEL_LOCK_MS = 1300;
export const DRAG_START_PX = 6;
export const DRAG_COMMIT_PX = 70;
export const DRAG_FOLLOW = 0.35;
export const DRAG_ROTATE_DEG_PER_PX = 0.004;
export const DRAG_WORDMARK_FACTOR = -0.08;
export const DRAG_SPRING_MS = 700;

export const PARALLAX_LERP = 0.06;
export const PARALLAX_FIG = { x: -18, y: -10, rotateDeg: 4, perspective: 1400 } as const;
export const PARALLAX_WORDMARK = { x: 46, y: 22 } as const;

export const LENS = { holdMs: 200, moveTolerancePx: 6, size: 230, zoom: 2.4 } as const;

export const ADD_LOOK_INTERVAL_MS = 220;
/** Letter size "add the whole look" uses; shoe sizes are always the shopper's choice. */
export const DEFAULT_SIZE = "M";
/** Most size chips per row in a hotspot tag (desktop / phone). */
export const CHIPS_PER_ROW = { desktop: 6, phone: 4 } as const;
/** Most sizes per row in the quick view. */
export const SIZES_PER_ROW = 4;
/** Drop countdowns tick once a second. */
export const TICK_MS = 1000;

export const FLY = { duration: 950, width: 120, height: 150, lift: 120, zoomFactor: 0.8 } as const;
export const COUNT_MS = 900;
export const BAG_ROLL = { outMs: 280, inMs: 520 } as const;

/**
 * Fullscreen zoom of the stage and the height (fraction of the viewport) it scales around.
 * Together they stand the model with about 5.5 % of headroom and 6.5 % below the feet. The
 * engine hands both to the stylesheet as `--fs-scale` and `--fs-origin-y`.
 */
export const FULLSCREEN_SCALE = 1.1;
export const FULLSCREEN_ORIGIN_Y = 0.605;

export const INTRO = {
  letterStagger: 45,
  letterMs: 700,
  counterMs: 1100,
  wipeMs: 1000,
  revealAtMs: 450,
  figureMs: 1500,
  navStagger: 50,
  preloadTimeoutMs: 8000,
} as const;

export const STORAGE_KEYS = { bag: "auren.bag.v1", currency: "auren.currency.v1" } as const;
