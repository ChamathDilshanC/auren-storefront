/**
 * @file layout.tsx
 * @description Root layout: Inter Tight (the only typeface), global tokens, the app-wide toaster
 * and metadata derived from the admin-managed store name.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-28
 * @module storefront/app
 */

import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";

import { AppToaster } from "@/components/app-toaster";
import { getCatalog } from "@/lib/catalog/get-catalog";

import "./globals.css";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#e4e4e4",
};

/**
 * Builds page metadata from the store settings.
 * @returns Title and description for the lookbook.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { settings, looks } = await getCatalog();
  return {
    title: `${settings.store_name} — Lookbook`,
    description: `${settings.store_name} techwear lookbook: ${looks.length} collaboration looks with shoppable pieces.`,
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Browser extensions write attributes onto <html> before hydration; this silences only
    // attribute mismatches on this element, not on its children.
    <html lang="en" className={interTight.variable} suppressHydrationWarning>
      <body>
        {children}
        <AppToaster />
      </body>
    </html>
  );
}
