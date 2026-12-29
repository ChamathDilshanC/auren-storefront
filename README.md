<div align="center">

# auren-storefront

**The AUREN lookbook: shop the look, not the grid.**

[![Latest release](https://img.shields.io/github/v/release/ChamathDilshanC/auren-storefront?label=release&color=0d0d0d)](https://github.com/ChamathDilshanC/auren-storefront/releases/latest)

[Visit the store](https://auren.chamathdilshan.com) · [Feature tour](#feature-tour) · [Setup](#setup-and-run) · [Architecture](#architecture)

</div>

https://github.com/user-attachments/assets/8d0dece3-3ce1-4f76-81f0-b704ba8dc30b

<p align="center"><sub>The storefront and its admin panel in 2 minutes 19 seconds. The player starts muted; turn the sound on for the music.</sub></p>

The AUREN **interactive techwear lookbook**: one full-viewport slide per collaboration
look, with a cut-out model on a seamless studio floor and frosted, shoppable hotspot tags.
Slides change with a clip-path wipe. Quick view, bag, search, index, hold-to-zoom and
fullscreen all run without the page ever scrolling. Stock and timed drops show on the tags
and in the quick view. The bag leads to a **checkout** (`/checkout`) with delivery or store
pickup, test-mode card, cash on delivery and pay at pickup. Orders are saved through the API
and take stock; the confirmation prints a tear-off receipt.

Part of the [AUREN platform](https://github.com/ChamathDilshanC/auren), mounted at
`apps/storefront`. The parent repository holds the requirements (`docs/PRD.md`),
architecture (`docs/ARCHITECTURE.md`), design system (`docs/DESIGN_SYSTEM.md`) and ADRs.
In particular, ADR-0003 covers the imperative lookbook engine.

## Feature tour

What a shopper sees, feature by feature. Each title opens the longer explanation in the parent
repository's [feature tour](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md).

<table>
<tr>
<td width="50%" valign="top">

![A full-screen look with a price tag on each garment](docs/features/look.webp)

**[The look](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#the-look)**<br>
One full-screen look instead of a grid. Every garment has a tag with its name and price, and
**+** adds the whole look to the bag.

</td>
<td width="50%" valign="top">

![Two looks on screen at once, in the middle of a change](docs/features/browse.webp)

**[Browse look by look](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#browse)**<br>
Drag, scroll or use the arrow keys, and the next look is uncovered like a curtain while its name,
number and total roll over.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![All ten looks on one screen](docs/features/index.webp)

**[Index](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#index)**<br>
The grid button shows the whole collection on one screen. Click a card to go straight to that
look.

</td>
<td width="50%" valign="top">

![The word denim typed in large letters with three results](docs/features/search.webp)

**[Search](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#search)**<br>
Results narrow with every letter. Click one and the store moves to its look and opens the
garment.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![A tag on a pair of jeans opened to show its sizes](docs/features/tags.webp)

**[Shop from the tag](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#shop-from-the-tag)**<br>
Point at a garment's tag and its sizes unfold. Click one and the piece flies into the bag.

</td>
<td width="50%" valign="top">

![The quick view of a denim shirt with colours, sizes and an add button](docs/features/quick-view.webp)

**[Quick view](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#quick-view)**<br>
Click the tag for a close-up, the description, colours and sizes, without leaving the look.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![A round lens showing the weave of the denim](docs/features/zoom.webp)

**[Hold to zoom](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#zoom)**<br>
Press and hold on a look. A round lens magnifies the fabric 2.4 times and follows the pointer.

</td>
<td width="50%" valign="top">

![EU shoe sizes beside a UK, US and foot-length table](docs/features/sizes.webp)

**[Shoe sizes](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#shoe-sizes)**<br>
EU sizes with the matching UK and US size and foot length. Shoes never get a guessed size.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![The bag with two garments and the totals](docs/features/bag.webp)

**[Bag](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#bag)**<br>
Quantities, delivery fee and total in one drawer. The bag is still there on the next visit in
the same browser.

</td>
<td width="50%" valign="top">

![The same jeans priced in rupees, dollars, euros and yen](docs/features/currencies.webp)

**[Currencies](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#currencies)**<br>
Rupees by default, with dollars, euros, pounds and yen at the day's exchange rate. Every price
counts to its new value.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![A look whose tags count down to the opening of a drop](docs/features/drop.webp)

**[Timed drops](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#timed-drops)**<br>
A countdown shows until the release opens. Buying then unlocks by itself, with a limit per
order.

</td>
<td width="50%" valign="top">

![The one-screen checkout](docs/features/checkout.webp)

**[One-screen checkout](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#checkout)**<br>
Contact, delivery, payment and total on one page. Cards run in test mode, so no money is taken.

</td>
</tr>
<tr>
<td width="50%" valign="top">

![The confirmation page with a printed receipt](docs/features/receipt.webp)

**[Receipt](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#receipt)**<br>
The confirmation prints a paper-style receipt. Pull it down to tear it off, or print another.

</td>
<td width="50%" valign="top">

![Three phones showing the store](docs/features/phones.webp)

**[Made for phones](https://github.com/ChamathDilshanC/auren/blob/main/docs/FEATURES.md#phones)**<br>
The same store on a small screen: swipe the looks, tap a garment, add it to the bag.

</td>
</tr>
</table>

<sub>Filmed on the live store on 29 December 2026. The shopper and the order are invented.</sub>

## Capabilities

| Capability | Status |
|---|---|
| Server-rendered shell from the API catalog (`GET /v1/catalog`), seed fallback | Implemented · Verified (build, browser) |
| Admin edits show on the next page load: the API calls `POST /api/revalidate` after every catalog change, with a 15 s background refresh as the fallback | Implemented · Verified (Vitest, production build + local API end to end) |
| Slide choreography: 1150 ms clip-path wipe with seam, counter reels, wordmark, info lines | Implemented · Verified (browser) |
| Navigation by arrows, keys (← →), drag, wheel, hint dots, index and search | Implemented · Verified (browser) |
| Figures placed by each look's subject box, on the stage and in the index cards (every model the same size, feet on one line, tightly cropped images keep their heads) | Implemented · Verified (browser, Vitest) |
| Hotspot tags with size chips, smart placement, fly-to-bag, count roll, toast | Implemented · Verified (browser) |
| Toasts through goey-toast (lookbook and checkout), lifted clear of the bottom row | Implemented · Verified (browser) |
| Quick view, bag drawer (qty, remove, totals, free-shipping note), add whole look | Implemented · Verified (browser) |
| Stock: sold-out sizes struck through, "Only n left", quantity limits in the bag, no buying past what is available | Implemented · Verified (browser, Vitest) |
| Timed drops: a countdown on the look, the tag and the quick view, buying locked before the start and after the end, a limit per order | Implemented · Verified (browser, Vitest) |
| Shoes in EU sizes with a UK / US / foot-length guide; a shoe size is always chosen by the shopper, never guessed | Implemented · Verified (browser, Vitest) |
| Currencies with counting price transitions; bag and currency persisted in `localStorage` | Implemented · Verified (browser, Vitest) |
| Store default currency (LKR in the seed) and live daily exchange rates supplied by the API | Implemented · Verified (browser, Vitest) |
| Checkout: delivery or pickup, contact and address validation, order summary, currency switch | Implemented · Verified (browser, Vitest) |
| Orders saved through `POST /api/orders`; a retry never places a second order; a refused order names the problem and offers the fix | Implemented · Verified (browser with the local API, Vitest) |
| One-screen checkout on desktop (contact and delivery · payment · summary with the pay button) whose type and spacing grow with the screen; fixed pay bar on phones | Implemented · Verified (browser at 2304, 1920, 1536, 1440, 1366, 1280, 1100, 1000, 820, 390 and 360 px) |
| Payments: test-mode card (test numbers only), cash on delivery, pay at pickup; Koko, Mintpay, Payzy, Apple Pay, Google Pay and PayPal shown with their logos as under development | Implemented · Verified (browser, Vitest) |
| Order confirmation with a printed, tear-off receipt (vendored Kokonut UI receipt printer) | Implemented · Verified (browser) |
| Hold-to-zoom lens (200 ms, 2.4×), fullscreen (`F`), custom cursor, `?rec` mode, intro loader | Implemented · Verified (browser) |
| Responsive rules at 1100 / 900 / 640 px (checkout form rows use container queries) | Implemented · Verified (browser, see below) |
| Reduced motion (all animations collapse to instant changes) | Implemented · Verified (Vitest, CSS review) |
| Security headers on every route; CSP and anti-framing in production builds | Implemented · Verified (Vitest, `pnpm start` + browser) |

## Stack

Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript (`strict`) ·
Tailwind CSS v4 for tokens, the base layer and the checkout · a dedicated `lookbook.css` for
the pixel-specified choreography · Vitest + jsdom.

Runtime dependencies besides Next.js and React (all MIT, versions pinned):

| Package | Why |
|---|---|
| `goey-toast` (+ its peer `motion`) | Toast notifications, built on Sonner |
| `clsx`, `tailwind-merge` | The `cn()` class helper (`src/lib/utils.ts`) used by the checkout and the vendored receipt printer |

## Prerequisites

- Node.js ≥ 20 (developed on 24) and pnpm 10 (`corepack enable`).
- Optional: the AUREN API on port 8000 (`services/api`). Without it the storefront renders
  the bundled seed catalog and the checkout cannot take orders.

## Setup and run

```bash
pnpm install
cp .env.example .env.local     # API_URL=http://localhost:8000
pnpm dev                       # http://localhost:3000
```

Append `?rec` to the URL for recording mode, which uses a larger cursor and skips the
intro loader.

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `API_URL` | For orders | Base URL of the AUREN API, read on the server only. If it is unset, or the API fails or times out after 5 s, the bundled seed renders and the server logs one line. Without it `POST /api/orders` answers 503 and the checkout says the store cannot take orders right now. |
| `REVALIDATE_SECRET` | No | Shared secret for `POST /api/revalidate`, at least 32 characters (`openssl rand -hex 32`). Set the same value as the API's `STOREFRONT_REVALIDATE_SECRET`. Unset or shorter → the endpoint answers 404 and edits appear within the 15 s fallback instead. |

The storefront holds no Supabase keys (parent ADR-0002). Its only secret is
`REVALIDATE_SECRET`, which can do nothing but refresh the cached catalog.

## Security headers

`next.config.ts` sends the headers built in `src/lib/security-headers.ts` with every route:

| Header | Value | When |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | Always |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Always |
| `Permissions-Policy` | camera, microphone, geolocation and topics off | Always |
| `Cross-Origin-Opener-Policy` | `same-origin` | Always |
| `X-Frame-Options` | `DENY` | Production builds |
| `Content-Security-Policy` | see below | Production builds |

The policy is `default-src 'self'`, with `connect-src 'self'` (the catalog is fetched on the
server), `img-src 'self' data: blob: https:` (look images may sit on any HTTPS host),
`font-src 'self'` (Inter Tight is self-hosted by `next/font`), `object-src 'none'`,
`base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. Scripts and styles
allow `'unsafe-inline'` because Partial Prerendering serves a static shell whose inline
bootstrap cannot carry a per-request nonce (Next.js CSP guide, "Without Nonces"); `eval` is
never allowed. Development (`pnpm dev`) skips the CSP and `X-Frame-Options` so hot reload
and iframe previews keep working. Strict-Transport-Security comes from the host (Vercel).

The checkout makes one browser-side request, to this site's own `/api/orders`, and neither
it nor the toasts load third-party code, so `connect-src 'self'` is enough (verified with a
`securitypolicyviolation` listener on a production build). Adding a third-party script, font, or browser-side request means adding
its origin to the policy and to the unit test. Vercel's preview toolbar is blocked by this policy on preview
deployments; production deployments do not inject it.

## Scripts and quality gates

| Command | Purpose |
|---|---|
| `pnpm dev` | Development server on port 3000 |
| `pnpm lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `pnpm typecheck` | `next typegen && tsc --noEmit` |
| `pnpm test` | Vitest unit tests (pure modules and DOM helpers, jsdom) |
| `pnpm build` / `pnpm start` | Production build and server on port 3000 |

All four gates (`lint`, `typecheck`, `test`, `build`) run in CI (`.github/workflows/ci.yml`)
on every pull request and on pushes to `main`.

## Checkout

`/checkout` (`src/app/checkout/page.tsx`, a server page) reads the same cached catalog and
renders the client `Checkout`. It is marked `noindex`. The bag and currency come from the
`localStorage` keys the lookbook writes, through `useStoredValue` (`useSyncExternalStore`),
so the page stays in step with other tabs. Every price comes from the catalog, never from
storage.

1. **Contact.** Email, name and phone. A field is checked when the shopper leaves it (an
   empty one only on submit), then live while they correct it. On submit the first invalid
   field takes focus and an error toast appears.
2. **Delivery.** Delivery (the store's shipping fee, free over the threshold) with its
   address, or store pickup (free; the summary shows the saving). The option shows the first
   sentence of the store's shipping note; the lookbook's quick view shows all of it.
3. **Payment.** Card in **test mode** (Visa, Mastercard and Amex logos; the detected
   network's logo shows in the number field), cash on delivery (delivery only) or pay at
   pickup (pickup only). The chosen option opens in place: the card fields sit inside the
   Card option. Koko, Mintpay and Payzy (buy now, pay later) and Apple Pay, Google Pay and
   PayPal are one quiet row of small logos under **"More ways to pay · Under
   development"**: they are `aria-disabled` buttons that only show a toast. **Add a coupon
   code** opens the coupon field, which is also a placeholder.
4. **Confirm.** The pay button sits in the order summary (a fixed bar on phones) and submits
   the form through its `form` attribute. The order goes to the API while a progress toast
   shows; then the bag is cleared, the card fields are emptied and the confirmation shows the
   order number and a receipt that prints, can be pulled down to tear off, and can be printed
   again. A line that can no longer be ordered as it is (sold out, fewer left, drop closed,
   over the drop's limit) blocks the order, and the summary offers "Change to n" or "Remove".

### Placing an order

```mermaid
sequenceDiagram
  participant B as Checkout (browser)
  participant S as POST /api/orders (storefront)
  participant API as AUREN API
  B->>S: order without card data, with an idempotency key (20 s limit)
  S->>API: POST /v1/orders, known fields only (12 s limit)
  API-->>S: 201 number · 409 reason · 422
  S->>S: expire the catalog after a sale or a stale-stock refusal
  S-->>B: number, or a reason
  B->>B: confirmation, or an alert and fresh stock (router.refresh)
```

- **What is sent:** the delivery method, the payment method, name, email, phone, the address
  (delivery only), the currency, the total the shopper saw, and product id, size and quantity
  per line. Card data is never part of it (`buildOrderRequest`, unit-tested). The API prices
  the order from the catalog itself; the sent total only detects that a price has changed.
- **Retries are safe.** `orderKeyFor` keeps the same idempotency key while the same order is
  retried, so a lost answer cannot place it twice. When the outcome is unknown the checkout
  says so ("We could not confirm your order") instead of claiming a failure.
- **Refusals (409):** `insufficient_stock`, `product_unavailable`, `price_changed`,
  `drop_not_started`, `drop_ended` and `drop_limit`. `describeFailure` turns each into a
  sentence that names the piece.
- **Responses of `/api/orders`:** 201 `{"number", "created_at"}` · 400 unreadable or over
  20 KB · 409 as above · 422 `invalid` · 502 `unconfirmed` · 503 `unavailable` · 405 for
  other methods. All are `no-store`, and the logs never contain shopper data.
- **No payment is taken.** Cards run in test mode, and the store sees the payment method only.
- **Known limit:** the endpoint has no rate limit of its own. In production add a Vercel
  Firewall rate-limit rule for `POST /api/orders` here and `POST /v1/orders` on the API.

## Stock, sizes and drops

`src/lib/catalog/availability.ts` holds every rule, as pure functions that the lookbook, the
bag and the checkout share. The API checks all of them again when an order is placed.

| Rule | Behaviour |
|---|---|
| Stock not tracked (`track_stock: false`) | Every offered size can be bought |
| Stock tracked | A size with 0 left is struck through and disabled. With 3 or fewer left the quick view says "Only n left" |
| Published stock | The API caps it at 10, which is also the most units of one line |
| Drop not started | A countdown shows; adding is disabled and unlocks by itself at the start time |
| Drop live / ended | Live: normal buying up to `max_per_order` units of the product across its sizes. Ended: "Drop ended", not for sale |
| Default size | M, or the closest size that is available, for letter sizes. Footwear has no default: the shopper picks a size |
| Bag from an earlier visit | Sizes that are no longer offered are dropped; lines over the limit stay with a message |

Countdowns use the browser's clock and update once a second; the API decides by its own
clock. The size guide (EU, UK, US men, US women, foot length) comes with the catalog, so it
needs no extra request.

### Payment logos

`src/components/checkout/payment-logos.tsx` draws every logo. All are trademarks of their
owners and are used only to identify payment options; swap in each provider's merchant brand
kit when it is integrated.

| Logo | Source |
|---|---|
| Visa, American Express, Apple Pay, Google Pay | Simple Icons 16.42.0 (CC0) vector paths, in each brand's colour |
| Mastercard | Its two-circle symbol, drawn in the brand colours |
| PayPal | PayPal's own wordmark SVG (`paypalobjects.com/paypal-ui/logos`) |
| Koko, Mintpay, Payzy | The logos on paykoko.com, mintpay.lk and payzy.lk (downloaded 2026-12-28), trimmed and scaled to 64 px tall PNGs in `src/assets/payment-logos/`, served without image optimisation |

### Test cards

Only these numbers pass, with any future expiry date and any 3-digit code (4 for Amex). Real
card numbers are rejected with "Test mode: only test cards are accepted".

| Number | Brand |
|---|---|
| 4242 4242 4242 4242 | Visa (filled by **Use test card**) |
| 4000 0566 5566 5556 | Visa debit |
| 5555 5555 5555 4444 | Mastercard |
| 2223 0031 2200 3222 | Mastercard (2-series) |
| 3782 822463 10005 | American Express |

Card details live only in component state. They are never sent, stored or logged, the
inputs use `autocomplete="off"` so browsers do not offer saved cards, and they are cleared
when the order is confirmed.

### Layout notes

- The document still never scrolls. The checkout scrolls inside its own fixed container,
  with a sticky header.
- The header (back link, "Checkout", test-mode pill) and page share one centred column with
  up to 1560 px of content.
- **One set of sizes that grows with the screen.** `.checkout` in `globals.css` defines
  `--co-room`, the height a desktop window has to spare above 657 px (0 to 380 px, held back
  on narrow windows). Type, inputs, gaps, the summary and thumbnails (`--co-*`) all grow with
  it: inputs from 40 to 55 px, section titles from 16 to 22 px, column gaps from 36 to 88 px.
  Phones and tablets use a fixed 200 px. Add a size there, not in a component.
- **From 1100 px everything fits one screen:** contact and delivery, payment, and the order
  summary with the pay button sit in three columns that start at a fixed distance from the
  header, so changing an option never moves the page. The confirmation and the empty bag are
  centred instead. Measured with two items in the bag: no scrolling at 2304 × 1029 (a 1536 px
  screen at 67 % zoom), 1920 × 937, 1536 × 864, 1536 × 730, 1440 × 789, 1366 × 657 and
  1280 × 720. At 1100 × 700 about 55 px scroll. Inline errors after a failed submit can add a
  little scroll.
- `compact:` (from 1100 px wide and under 960 px tall) only puts the two delivery options side
  by side, which saves the row that would make the page scroll, and trims the bottom padding.
- The summary's item list scrolls inside itself past two items, so the total and pay
  button stay in view. A line's price sits beside its size, so a long rupee price never cuts
  the product name off.
- 900–1099 px: the form (one column) scrolls beside a sticky summary that holds the pay
  button. Below 900 px the summary collapses into a "Show order summary" bar above the
  form and the pay button moves to a fixed bar at the bottom.
- Each form column is a size container: field pairs sit two-up once the column is 280 px
  wide (name and phone stay full width on phones). Delivery and payment options are rows of
  one ruled box; only the delivery options pair up, on tablets (900–1099 px) and on compact
  screens once the column is 340 px wide. A paired option narrower than 230 px hides its icon
  so the title stays on one line.
- On phones, toasts sit above the fixed pay bar: the checkout sets `--toast-offset` (80 px,
  or 164 px while the bar shows an alert) through `:root:has([data-pay-bar])`, and the toaster
  reads it.
- On phones the summary opens by itself when a line has a problem.
- The back link and **Use test card** have padded hit areas of at least 24 px.
- Inputs use 16 px text below 640 px so iOS does not zoom into them.

## Architecture

```mermaid
flowchart LR
  P["app/page.tsx<br/>(server)"] -->|getCatalog| C["lib/catalog<br/>fetch + normalise<br/>'use cache'"]
  C -->|HTTP| API[(AUREN API)]
  C -.->|fallback| S[seed-catalog.json]
  P --> L["components/lookbook/Lookbook.tsx<br/>(client shell, data-el hooks)"]
  L -->|useEffect| E["lib/lookbook/engine.ts<br/>LookbookEngine"]
  E --> M["pure modules<br/>layout · money · bag · search<br/>placement · crop · format"]
  E --> V["view controllers<br/>wordmark · hotspots · panels · quick view<br/>bag drawer · search · index · lens · cursor"]
  E -->|"checkout()"| K["app/checkout/page.tsx<br/>(server)"]
  K -->|getCatalog| C
  K --> CO["components/checkout/Checkout.tsx<br/>(client)"]
  CO --> CL["lib/checkout<br/>cards · order · validation<br/>payment-methods · order-request"]
  CO -->|"send-order"| O["app/api/orders/route.ts<br/>(server)"]
  O -->|"POST /v1/orders"| API
  M --- AV["lib/catalog/availability.ts<br/>stock · drops · sizes"]
  CL --- AV
  L -. "notify()" .-> T["lib/notify.ts<br/>goey-toast"]
  CO -. "notify()" .-> T
```

- **Data.** `getCatalog()` is a `'use cache'` function tagged `catalog`, with
  `cacheLife({ stale: 300, revalidate: 15, expire: 300 })`. See
  [Catalog refresh](#catalog-refresh).
  `normalizeCatalog()` validates the response and keeps only published looks and products
  and active currencies. Malformed data never reaches the UI.
- **Shell.** React renders the static chrome once and marks every element the engine needs
  with a `data-el` hook. The engine throws early if a hook is missing.
- **Engine.** The choreography is imperative: WAAPI, clip-path and transforms (parent
  ADR-0003). `LookbookEngine` is created in `useEffect` and destroyed on cleanup. One
  `AbortController` owns every listener and all timers are tracked, so Strict Mode
  double-mounts and Fast Refresh leave no duplicates behind.
- **Timings.** Every specified duration, easing and threshold lives in
  `src/lib/lookbook/constants.ts`.
- **Toasts.** The engine stays free of React: it calls `options.notify(message, tone)`,
  which `Lookbook.tsx` maps to `notify()` in `src/lib/notify.ts`. `AppToaster` (root
  layout) hosts goey-toast with sounds off and Escape left to the panels.
- **Figures.** `src/lib/lookbook/layout.ts` places every model by its look's subject box
  (fractions of the image, set in the admin). On the stage the box is 80 % of the viewport
  height with its bottom edge on the floor line at 90.5 % (phones: 60 % / 78 %). In the
  index the box is 82 % of the card's figure area with its bottom at 90 %
  (`computeCardFigure`), so a tightly cropped image keeps its head and every card shows the
  model at the same size. A box that does not hug the model shows here: feet below the
  floor shadow, or a model larger or smaller than the others.
- **Currency.** The catalog's `settings.default_currency` is the first-visit currency; a
  stored choice wins. The API applies live daily rates to the catalog when it can and says
  so in `exchange_rates` (`live` with a date, or `stored`).

### Catalog refresh

```mermaid
sequenceDiagram
  participant A as Admin
  participant API as AUREN API
  participant S as Storefront
  participant V as Visitor
  A->>API: save (POST / PUT / PATCH / DELETE)
  API->>S: POST /api/revalidate (Bearer secret, 3 s timeout)
  S->>S: revalidateTag("catalog", { expire: 0 })
  API-->>A: 2xx (even if the refresh failed)
  V->>S: next page load
  S->>API: GET /v1/catalog (fresh, no CDN copy)
  S-->>V: page with the change
```

- **On demand.** After every successful catalog change the API calls
  `POST /api/revalidate` (`src/app/api/revalidate/route.ts`). The handler compares the
  bearer token with `REVALIDATE_SECRET` in constant time (`src/lib/catalog/revalidate.ts`)
  and expires the `catalog` tag at once (`expire: 0`). The next visitor waits for fresh
  data instead of receiving the old page, and later visitors get the cached copy.
- **After an order.** `POST /api/orders` expires the same tag after a sale, and after a
  refusal that proves the cached stock wrong. A route handler cannot refresh a page that is
  already open, so the checkout also calls `router.refresh()`.
- **Fallback.** If the call is lost, `revalidate: 15` refreshes the catalog in the
  background and `expire: 300` caps how old a page can ever be. `stale: 300` keeps the
  catalog in the App Shell (a lower value turns the page dynamic).
- **No second cache.** The API serves the catalog with
  `Cache-Control: public, max-age=0, must-revalidate`, so no CDN keeps an older copy
  between the API and the storefront.
- **Responses.** 200 `{"revalidated": true}` · 401 for a missing or wrong token · 404
  when the secret is unset or shorter than 32 characters · 405 for other methods. All
  responses are `no-store`.

### Layout

```text
src/
├── app/                  layout (Inter Tight, metadata, toaster), page, checkout/, tokens,
│                         api/revalidate (catalog refresh), api/orders (places orders)
├── assets/payment-logos/ Koko, Mintpay and Payzy logos (PNG, 64 px tall)
├── components/
│   ├── lookbook/         Lookbook.tsx (client shell) + lookbook.css (choreography)
│   ├── checkout/         Checkout, OrderSummary, OrderConfirmation, fields, icons, logos, thumbs
│   ├── ui/               vendored Kokonut UI receipt printer (MIT; changes listed in its header)
│   └── app-toaster.tsx   the goey-toast host
└── lib/
    ├── catalog/          types, normalise, availability rules, server loader, refresh auth, bundled seed
    ├── checkout/         checkout rules: cards, order totals, validation, payment methods, order requests
    ├── lookbook/         engine + controllers + pure modules (*.test.ts beside them)
    ├── notify.ts         toast helpers (notify, under development, progress)
    ├── use-now.ts        the current time as React state (null while prerendering)
    ├── use-stored-value.ts  localStorage as an external store (cross-tab)
    ├── utils.ts          cn() class helper
    └── security-headers.ts  response headers and CSP for next.config.ts
```

## Interaction reference

| Input | Effect |
|---|---|
| ← / → , arrow buttons, wheel, drag (≥ threshold) | Previous / next look (wraps) |
| Hint dots, index card, search result | Jump to a look |
| Tag hover / tap, size chip | Show the size chips; add one piece |
| `+` | Add every available piece of the look in size M (or the closest), then open the quick view of the shoes to choose a size |
| Press and hold on the model (200 ms) | Zoom lens, 2.4× |
| `F` | Toggle fullscreen |
| `Esc` | Close the open menu or panel, then leave fullscreen |

## Accessibility

- Panels are `role="dialog"` with `aria-modal`. The open panel traps Tab and Shift+Tab and
  returns focus to its trigger when it closes. Closed panels are `inert`.
- Slide changes are announced through a polite live region. goey-toast announces toasts
  through its own visually hidden `role="status"` region (errors through `role="alert"`).
- All controls are real buttons with visible focus.
- Checkout: native radios inside the option rows (arrow keys work), labels on every field,
  errors linked with `aria-describedby` and `aria-invalid`, focus moved to the first invalid
  field, and focus moved to the confirmation heading after an order.
- Sold-out sizes are `disabled` buttons with "sold out" in their name, not only struck
  through. A refused order is announced through `role="alert"` beside the pay button.
- `prefers-reduced-motion` collapses every WAAPI animation and timer delay to zero
  (`Motion` in `src/lib/lookbook/dom.ts`). A CSS override covers the stylesheet animations.

## Browser verification

Verified in Chrome on 2026-12-25 at desktop width (2304 × 1029 CSS px). Phone (390 × 844)
and tablet (900 × 700, 1024 × 768) widths were checked in same-origin iframes, because the
browser window could not be narrowed. The checks covered layout and responsive rules,
navigation, tags, quick view, bag, currencies, search, index, lens, fullscreen enter and
exit, toasts, and a clean console. The page never scrolls.

On 2026-12-28 a production build (`pnpm build && pnpm start`) was checked in Chrome with
the security headers on: the shell hydrated, look images loaded, slide changes and quick
view worked, and no `securitypolicyviolation` event fired.

On 2026-12-28 the checkout was checked in Chrome against the local API: bag → Checkout
navigation, empty-form validation and focus, a non-test card rejected, **Use test card**,
card, cash on delivery and pay-at-pickup orders, the under-development and coupon toasts,
the currency switch, the confirmation with the printing receipt and the tear-off, the bag
cleared in other tabs, and the lookbook's add-to-bag toasts. Desktop (2304 px) was checked
in the window; 390, 640 and 900 px in same-origin iframes, with no horizontal overflow. A
production build showed no `securitypolicyviolation` event during the whole flow.

On 2026-12-29 the reworked checkout was checked in Chrome with `pnpm dev` and the local API.
Same-origin iframes with two items in the bag at 2300 × 1104, 2304 × 1029, 1920 × 1080,
1920 × 937, 1536 × 864, 1536 × 730, 1440 × 900, 1440 × 789, 1366 × 657, 1280 × 720,
1100 × 700, 1000 × 800, 820 × 1100, 390 × 844 and 360 × 740 showed no horizontal overflow, and
no scrolling from 1280 px wide. In the window (2304 px): an error on leaving the email
field, all errors and the focus on submit, the opened coupon field, delivery and pickup, a
test-card order and pay-at-pickup orders through to the confirmation, the empty bag, the
refusal message without an API, and both option groups by keyboard.

On 2026-12-28 a look with a tightly cropped 1060 × 1484 cut-out (model from the top edge
to the bottom edge, subject box detected in the admin) was checked against the local stack.
On the stage at 1920 × 937 its feet sat on the floor line (848 px, 90.5 %) with the head at
98 px, and at 390 × 844 the feet sat at 658 px (78 %). In the index all six cards showed
their models at the same size, the new one with its head inside the card.

On 2026-12-28 the catalog refresh was checked end to end with a production build
(`pnpm build && pnpm start`) against the local API: a season changed in the admin showed
on the very next storefront request (`x-nextjs-cache: MISS`, then `HIT`), and changing it
back did the same. The endpoint answered 401 without a token or with a wrong one, and 405
to `GET`.

On 2026-12-28 fullscreen was checked at 2304 × 1113: the head sat 5.5 % (61 px) below the
top edge and the feet at 93.6 %, and leaving fullscreen restored the normal stage. Fullscreen
scales the stage 1.1× around 60.5 % of the height (`FULLSCREEN_*` in `constants.ts`).

On 2026-12-28 stock, drops and saved orders were checked in Chrome against the local API and
database. At 2304 px: the drop countdown on the look, tag and quick view, a locked drop, a
sold-out size, "Only 2 left", the per-order limit, the shoe size guide and the whole-look
flow. In the checkout: an order that another shopper had just made impossible was refused,
showed the fresh stock and was placed after "Change to 1"; the request held no card data; an
offline attempt said the order could not be confirmed. The production build placed a pickup
order with no `securitypolicyviolation` event. 390, 360 and 820 px were checked in
same-origin iframes: no horizontal overflow, the title in the same place on every look, and
the toast clear of the alert in the pay bar. The one-screen sizes above were measured again.

Reduced motion was verified by unit test only. No assistive-technology run has been done
yet (**Open Question**).

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Seed data shows instead of admin edits | `API_URL` is unset, or the API is down. Check the server log for `[catalog] falling back…`. |
| Admin edits take up to 15 s to show | The on-demand refresh is off or failing. Set the same secret in `REVALIDATE_SECRET` here and `STOREFRONT_REVALIDATE_SECRET` in the API, and point `STOREFRONT_REVALIDATE_URL` at `https://<storefront>/api/revalidate`. The API logs `storefront revalidation failed` or `rejected` when the call does not succeed. |
| Dev overlay: "URL data during prerendering" | A `cacheLife` `stale` below 5 min keeps data out of the App Shell. Keep `stale` at 300 or more. |
| Hydration warning about attributes on `<html>` | A browser extension injected them. `<html>` sets `suppressHydrationWarning` for that reason only. |
| Port 3000 in use | Stop the other process, or run `pnpm exec next dev --port <n>`. |
| "Test mode: only test cards are accepted" | The checkout accepts only the numbers in [Test cards](#test-cards). |
| A model's feet sink below the floor shadow, or it looks larger or smaller than the others | The look's subject box does not hug the model. In the admin, open the look's Details tab, choose **Detect from image** (or draw the box), then **Save look**. |
| "The store cannot take orders right now" | `API_URL` is unset on the storefront. The lookbook still works from the bundled seed. |
| "We could not confirm your order" | The API did not answer in time. Trying again is safe: the same order is never placed twice. The server log shows `[orders]` lines without shopper data. |
| A size is sold out but the store has it | Stock is tracked for that product and no units are left. Receive stock in the admin, or turn tracking off for the product. |
| Checkout says the bag is empty | The bag is per browser origin (`localStorage`): `localhost:3000` and the deployed site keep separate bags. |
| A new script, font or browser-side request (or a plain-`http:` image) is blocked in production | The CSP does not allow it. Add the origin in `src/lib/security-headers.ts` and its test, or serve the image over HTTPS. |

## Contributing

Follow [`AGENTS.md`](AGENTS.md) and the parent policy. Use a branch per task, run all four
gates, keep the docs in the same PR, and keep branches after merging.
