/**
 * @file checkout-icons.tsx
 * @description The checkout's small line icons (1.4 px strokes, `currentColor`), drawn inline
 * so the page needs no icon package or external requests. All are decorative.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

function Icon({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5", className)}
    >
      {children}
    </svg>
  );
}

/** Delivery van. */
export const TruckIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M3 6.5h11v9H3zM14 9.5h3.6l2.9 3v3H14" />
    <circle cx="7" cy="17.5" r="1.6" />
    <circle cx="17" cy="17.5" r="1.6" />
  </Icon>
);

/** Shop front. */
export const StoreIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M4 9.5 5.2 5h13.6L20 9.5M4 9.5h16M4 9.5c0 1.4 1.1 2.3 2.7 2.3s2.6-.9 2.6-2.3c0 1.4 1.1 2.3 2.7 2.3s2.7-.9 2.7-2.3c0 1.4 1 2.3 2.6 2.3S20 10.9 20 9.5M5.5 12v7h13v-7M10 19v-4h4v4" />
  </Icon>
);

/** Payment card. */
export const CardIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
    <path d="M3 9.5h18M6.5 15h3" />
  </Icon>
);

/** Banknote. */
export const CashIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="3" y="6.5" width="18" height="11" rx="1.2" />
    <circle cx="12" cy="12" r="2.3" />
    <path d="M6.5 9.5v5M17.5 9.5v5" />
  </Icon>
);

/** Calendar with three payment dates: buy now, pay later in instalments. */
export const InstalmentsIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="4" y="5.5" width="16" height="14" rx="1.5" />
    <path d="M4 9.5h16M8.5 3.5v4M15.5 3.5v4" />
    <circle cx="8.5" cy="14.5" r="0.9" />
    <circle cx="12" cy="14.5" r="0.9" />
    <circle cx="15.5" cy="14.5" r="0.9" />
  </Icon>
);

/** Wallet with a card tucked in: a digital wallet. */
export const WalletIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="3.5" y="7" width="17" height="12.5" rx="1.5" />
    <path d="M6.5 7 15.5 4.2a1 1 0 0 1 1.3.95V7M20.5 11h-3.6a2.1 2.1 0 0 0 0 4.2h3.6" />
    <circle cx="17" cy="13.1" r="0.5" />
  </Icon>
);

/** Closed padlock. */
export const LockIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
    <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
  </Icon>
);

/** Left arrow. */
export const ArrowLeftIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Icon>
);

/** Check mark. */
export const CheckIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);

/** Price tag. */
export const TagIcon = ({ className }: { className?: string }) => (
  <Icon className={className}>
    <path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1 1 0 0 1 0 1.4l-7.2 7.2a1 1 0 0 1-1.4 0z" />
    <circle cx="8" cy="8" r="1.3" />
  </Icon>
);
