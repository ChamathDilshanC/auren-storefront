# auren-storefront

The AUREN **interactive techwear lookbook**: one full-viewport slide per collaboration
look, with a cut-out model on a seamless studio floor and frosted, shoppable hotspot tags.
Slides change with a clip-path wipe. Quick view, bag, search, index, hold-to-zoom and
fullscreen all run without the page ever scrolling.

Part of the [AUREN platform](https://github.com/ChamathDilshanC/auren), mounted at
`apps/storefront`. The parent repository holds the requirements (`docs/PRD.md`),
architecture (`docs/ARCHITECTURE.md`), design system (`docs/DESIGN_SYSTEM.md`) and ADRs.
In particular, ADR-0003 covers the imperative lookbook engine.

## Capabilities

| Capability | Status |
|---|---|
| Server-rendered shell from the API catalog (`GET /v1/catalog`), seed fallback | Implemented · Verified (build, browser) |
| Slide choreography: 1150 ms clip-path wipe with seam, counter reels, wordmark, info lines | Implemented · Verified (browser) |
| Navigation by arrows, keys (← →), drag, wheel, hint dots, index and search | Implemented · Verified (browser) |
| Hotspot tags with size chips, smart placement, fly-to-bag, count roll, toast | Implemented · Verified (browser) |
| Quick view, bag drawer (qty, remove, totals, free-shipping note), add whole look | Implemented · Verified (browser) |
| Currencies with counting price transitions; bag and currency persisted in `localStorage` | Implemented · Verified (browser, Vitest) |
| Hold-to-zoom lens (200 ms, 2.4×), fullscreen (`F`), custom cursor, `?rec` mode, intro loader | Implemented · Verified (browser) |
| Responsive rules at 1100 / 900 / 640 px | Implemented · Verified (browser, see below) |
| Reduced motion (all animations collapse to instant changes) | Implemented · Verified (Vitest, CSS review) |
| Security headers on every route; CSP and anti-framing in production builds | Implemented · Verified (Vitest, `pnpm start` + browser) |

## Stack

Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript (`strict`) ·
Tailwind CSS v4 for tokens and the base layer · a dedicated `lookbook.css` for the
pixel-specified choreography · Vitest + jsdom. There are no runtime dependencies beyond
Next.js and React.

## Prerequisites

- Node.js ≥ 20 (developed on 24) and pnpm 10 (`corepack enable`).
- Optional: the AUREN API on port 8000 (`services/api`). Without it the storefront renders
  the bundled seed catalog.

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
| `API_URL` | No | Base URL of the AUREN API, read on the server only. If it is unset, or the API fails or times out after 5 s, the bundled seed renders and the server logs one line. |

The storefront holds no Supabase keys or other secrets (parent ADR-0002).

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

Adding a third-party script, font, or browser-side request means adding its origin to the
policy and to the unit test. Vercel's preview toolbar is blocked by this policy on preview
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
```

- **Data.** `getCatalog()` is a `'use cache'` function with
  `cacheLife({ stale: 300, revalidate: 30, expire: 3600 })`. The server regenerates it in
  the background every 30 s, so admin edits appear within about half a minute.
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

### Layout

```text
src/
├── app/                  layout (Inter Tight, metadata), page, global tokens
├── components/lookbook/  Lookbook.tsx (client shell) + lookbook.css (choreography)
└── lib/
    ├── catalog/          types, normalise, server loader, bundled seed
    ├── lookbook/         engine + controllers + pure modules (*.test.ts beside them)
    └── security-headers.ts  response headers and CSP for next.config.ts
```

## Interaction reference

| Input | Effect |
|---|---|
| ← / → , arrow buttons, wheel, drag (≥ threshold) | Previous / next look (wraps) |
| Hint dots, index card, search result | Jump to a look |
| Tag hover / tap, size chip, `+` | Size chips; add one piece; add the whole look in size M |
| Press and hold on the model (200 ms) | Zoom lens, 2.4× |
| `F` | Toggle fullscreen |
| `Esc` | Close the open menu or panel, then leave fullscreen |

## Accessibility

- Panels are `role="dialog"` with `aria-modal`. The open panel traps Tab and Shift+Tab and
  returns focus to its trigger when it closes. Closed panels are `inert`.
- Slide changes are announced through a polite live region. Toasts use `role="status"`.
- All controls are real buttons with visible focus.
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

Reduced motion was verified by unit test only. No assistive-technology run has been done
yet (**Open Question**).

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Seed data shows instead of admin edits | `API_URL` is unset, or the API is down. Check the server log for `[catalog] falling back…`. |
| Dev overlay: "URL data during prerendering" | A `cacheLife` `stale` below 5 min keeps data out of the App Shell. Keep `stale` at 300 or more. |
| Hydration warning about attributes on `<html>` | A browser extension injected them. `<html>` sets `suppressHydrationWarning` for that reason only. |
| Port 3000 in use | Stop the other process, or run `pnpm exec next dev --port <n>`. |
| A new script, font or browser-side request (or a plain-`http:` image) is blocked in production | The CSP does not allow it. Add the origin in `src/lib/security-headers.ts` and its test, or serve the image over HTTPS. |

## Contributing

Follow [`AGENTS.md`](AGENTS.md) and the parent policy. Use a branch per task, run all four
gates, keep the docs in the same PR, and keep branches after merging.
