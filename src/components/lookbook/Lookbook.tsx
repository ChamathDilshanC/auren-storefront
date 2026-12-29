"use client";

/**
 * @file Lookbook.tsx
 * @description React shell of the lookbook: server-rendered chrome markup with `data-el` hooks,
 * handed to the imperative {@link LookbookEngine} after hydration together with the app services
 * it needs (toasts, client-side navigation to the checkout).
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/components/lookbook
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import type { Catalog } from "@/lib/catalog/types";
import { LookbookEngine } from "@/lib/lookbook/engine";
import { collabName, lookTotalUsd, pad2, positionsLabel } from "@/lib/lookbook/format";
import { formatUsdIn, resolveCurrency } from "@/lib/lookbook/money";
import { notify } from "@/lib/notify";

import "./lookbook.css";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Props of {@link Lookbook}. */
export interface LookbookProps {
  /** Published catalog with at least one look. */
  catalog: Catalog;
}

/**
 * The full-viewport lookbook. Renders once; all motion and state live in the engine, which is
 * created after mount and destroyed on unmount (safe under Strict Mode double effects).
 * Passing a different `catalog` rebuilds the engine.
 * @param props - The catalog to present.
 * @returns The lookbook root.
 */
export function Lookbook({ catalog }: LookbookProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const recording = new URLSearchParams(window.location.search).has("rec");
    const engine = new LookbookEngine(root, catalog, {
      recording,
      notify: (message, tone) => notify(message, tone),
      navigate: (href) => router.push(href),
    });
    engine.start();
    // The bag drawer leads to the checkout; warm it up so the step feels instant.
    router.prefetch("/checkout");
    return () => engine.destroy();
  }, [catalog, router]);

  const first = catalog.looks[0];
  const store = catalog.settings.store_name;
  // Server render uses the store default; the engine then applies the shopper's stored choice.
  const base = resolveCurrency(catalog.currencies, null, catalog.settings.default_currency);

  return (
    <div ref={rootRef} className="lb is-pre">
      <h1 className="sr-only">{store} lookbook</h1>

      <div className="stage" data-el="stage" data-cursor="Drag">
        <div className="wm" aria-hidden="true">
          <div className="wm-move" data-el="wordmark" />
        </div>
        <div className="layers" data-el="layers" />
      </div>

      <header className="nav">
        <div className="nav-left">
          <Link className="logo nav-mask" href="/" aria-label={`${store} home`}>
            <span className="nav-in">{store}</span>
          </Link>
          <span className="nav-mask">
            <button className="nav-in icon-btn" type="button" data-el="open-index" data-cursor="Index" aria-label="Open the index">
              <GridIcon />
            </button>
          </span>
          <span className="nav-mask">
            <button className="nav-in icon-btn" type="button" data-el="open-search" aria-label="Search the archive">
              <SearchIcon />
            </button>
          </span>
          <span className="nav-mask fs-item">
            <button className="nav-in link" type="button" data-el="fullscreen" aria-pressed="false">
              <span className="mask">
                <span className="roll" data-el="fullscreen-label">
                  Fullscreen
                </span>
              </span>
            </button>
          </span>
        </div>

        <div className="nav-right">
          <div className="cur" data-el="currency">
            <span className="nav-mask">
              <button
                className="nav-in link cur-btn"
                type="button"
                data-el="currency-button"
                aria-haspopup="listbox"
                aria-expanded="false"
                aria-label="Currency"
              >
                <span className="mask">
                  <span className="roll" data-el="currency-code">
                    {base.code}
                  </span>
                </span>
                <span className="caret" aria-hidden="true" />
              </button>
            </span>
            <div className="cur-menu" data-el="currency-menu" role="listbox" aria-label="Currency">
              {catalog.currencies.map((currency) => (
                <button
                  key={currency.code}
                  type="button"
                  role="option"
                  aria-selected={currency.code === base.code}
                  data-code={currency.code}
                >
                  <span>{currency.code}</span>
                  <span>{currency.symbol}</span>
                </button>
              ))}
            </div>
          </div>
          <span className="nav-mask account-item">
            <button className="nav-in link" type="button" data-el="account">
              Account
            </button>
          </span>
          <span className="nav-mask">
            <button className="nav-in link" type="button" data-el="bag-button" aria-label="Bag, 0 items">
              <span className="bag-word" data-el="bag-word">
                Bag
              </span>{" "}
              (
              <span className="mask">
                <span className="roll" data-el="bag-count">
                  0
                </span>
              </span>
              )
            </button>
          </span>
        </div>
      </header>

      <div className="counter" aria-hidden="true">
        {[0, 1].map((reel) => (
          <span className="reel" key={reel}>
            <span className="reel-col" data-el={`reel-${reel}`}>
              {DIGITS.map((digit) => (
                <span key={digit}>{digit}</span>
              ))}
            </span>
          </span>
        ))}
        <span className="counter-total" data-el="counter-total">
          /{pad2(catalog.looks.length)}
        </span>
      </div>
      <div className="progress" data-intro="clip" aria-hidden="true">
        <i data-el="progress" />
      </div>

      <button className="arrow arrow-prev" type="button" data-el="prev" data-intro="clip" aria-label="Previous look">
        <span className="tri" />
      </button>
      <button className="arrow arrow-next" type="button" data-el="next" data-intro="clip" aria-label="Next look">
        <span className="tri" />
      </button>

      <section className="info" aria-label="Look details">
        <p className="info-title">
          <span className="mask">
            <span data-el="line-collab">{collabName(first)}</span>
          </span>
          <span className="mask">
            <span data-el="line-season">Season: {first.season}</span>
          </span>
        </p>
        <p className="info-sub">
          <span className="mask">
            <span data-el="line-positions">{positionsLabel(first.products.length)}</span>
          </span>
          <span className="mask">
            <span data-el="line-sizes">Size: {first.size_range}</span>
          </span>
          {/* Filled by the engine: a countdown needs the shopper's clock, not the prerender's. */}
          <span className="mask">
            <span data-el="line-drop" />
          </span>
        </p>
        <div className="info-total">
          <span className="mask">
            <span data-el="line-total">Total: {formatUsdIn(lookTotalUsd(first), base)}</span>
          </span>
          <button
            className="add-look"
            type="button"
            data-el="add-look"
            data-cursor="Add look"
            aria-label="Add every piece of this look to the bag"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
      </section>

      <div className="collab" data-intro="clip" aria-hidden="true">
        <div className="collab-in" data-el="collab-inner">
          <span data-el="collab-primary">{first.collab_primary.toUpperCase()}</span>
          <span className="collab-x">×</span>
          <span data-el="collab-partner">{first.collab_partner.toUpperCase()}</span>
        </div>
      </div>

      <div className="hint" data-intro="clip">
        <span className="hint-drag">
          <b>Drag</b> to browse
        </span>
        <span className="dots">
          {catalog.looks.map((look, i) => (
            <button
              key={look.id}
              className={i === 0 ? "dot is-active" : "dot"}
              type="button"
              data-dot={i}
              data-cursor={pad2(i + 1)}
              aria-label={`Go to look ${pad2(i + 1)}, ${collabName(look)}`}
            >
              <i />
            </button>
          ))}
        </span>
        <span className="hint-hold">
          <b>Hold</b> to zoom
        </span>
      </div>

      <div className="scrim" data-el="scrim" aria-hidden="true" />

      <aside className="drawer qv" data-el="qv" role="dialog" aria-modal="true" aria-labelledby="qv-title">
        <div className="drawer-head">
          <p className="drawer-kicker" data-el="qv-head" />
          <button className="x" type="button" data-el="qv-close" aria-label="Close quick view">
            <CloseIcon />
          </button>
        </div>
        <div className="drawer-body" data-el="qv-body" />
      </aside>

      <aside className="drawer bag" data-el="bag" role="dialog" aria-modal="true" aria-labelledby="bag-title">
        <div className="drawer-head">
          <h2 className="drawer-title" id="bag-title" data-el="bag-title">
            Bag (0)
          </h2>
          <button className="x" type="button" data-el="bag-close" aria-label="Close bag">
            <CloseIcon />
          </button>
        </div>
        <div className="drawer-body bag-rows" data-el="bag-rows" />
        <div className="bag-foot" data-el="bag-foot" hidden />
      </aside>

      <section className="search" data-el="search" role="dialog" aria-modal="true" aria-labelledby="search-title">
        <div className="search-in">
          <div className="panel-head">
            <h2 id="search-title">Search the archive</h2>
            <button className="x" type="button" data-el="search-close" aria-label="Close search">
              <CloseIcon />
            </button>
          </div>
          <label className="sr-only" htmlFor="lb-search-input">
            Search pieces by name, code, collaboration, season or colour
          </label>
          <input
            id="lb-search-input"
            className="search-input"
            data-el="search-input"
            type="search"
            placeholder="Trench, boot, parka…"
            autoComplete="off"
            spellCheck={false}
          />
          <p className="search-count" data-el="search-count" aria-live="polite" />
          <div className="search-grid" data-el="search-grid" />
        </div>
      </section>

      <section className="index" data-el="index" role="dialog" aria-modal="true" aria-labelledby="index-title">
        <div className="panel-head">
          <h2 id="index-title" data-el="index-title">
            Index
          </h2>
          <button className="x" type="button" data-el="index-close" aria-label="Close index">
            <CloseIcon />
          </button>
        </div>
        <div className="index-grid" data-el="index-grid" />
      </section>

      <div className="lens" data-el="lens" aria-hidden="true">
        <div className="lens-in" data-el="lens-inner">
          <span className="lens-chip">2.4×</span>
        </div>
      </div>

      <div className="cursor" data-el="cursor" aria-hidden="true">
        <span className="cursor-dot" />
        <span className="cursor-label">
          <span data-el="cursor-label" />
        </span>
      </div>

      <div className="loader" data-el="loader" aria-hidden="true">
        <div className="loader-word">
          {[...store].map((char, i) => (
            <span className="loader-ch" key={i}>
              <i>{char === " " ? "\u00a0" : char}</i>
            </span>
          ))}
        </div>
        <span className="loader-count-mask">
          <span className="loader-count" data-el="loader-count">
            000
          </span>
        </span>
      </div>

      <noscript>
        <p className="noscript">The {store} lookbook needs JavaScript to run.</p>
      </noscript>
      <p className="sr-only" aria-live="polite" data-el="live" />
    </div>
  );
}

function GridIcon() {
  const dots = [3, 8, 13];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      {dots.flatMap((y) => dots.map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" fill="currentColor" />))}
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <circle cx="7" cy="7" r="4.6" />
      <path d="M10.4 10.4 14 14" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" strokeLinecap="round" />
    </svg>
  );
}
