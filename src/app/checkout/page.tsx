/**
 * @file page.tsx
 * @description The checkout route (`/checkout`): loads the published catalog on the server (the
 * same cached loader as the lookbook) and renders the client checkout, which reads the bag from
 * the browser. Not indexed by search engines.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/app/checkout
 */

import type { Metadata } from "next";

import { Checkout } from "@/components/checkout/Checkout";
import { getCatalog } from "@/lib/catalog/get-catalog";

/**
 * Builds the page metadata from the store name.
 * @returns Title and robots directives.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getCatalog();
  return {
    title: `Checkout — ${settings.store_name}`,
    robots: { index: false, follow: false },
  };
}

export default async function CheckoutPage() {
  const catalog = await getCatalog();
  return <Checkout catalog={catalog} />;
}
