/**
 * @file page.tsx
 * @description The storefront's only page: loads the published catalog on the server and
 * renders the interactive lookbook.
 * @author ChamathDilshanC
 * @created 2026-12-24
 * @lastModified 2026-12-24
 * @module storefront/app
 */

import { Lookbook } from "@/components/lookbook/Lookbook";
import { getCatalog } from "@/lib/catalog/get-catalog";

export default async function Page() {
  const catalog = await getCatalog();
  return <Lookbook catalog={catalog} />;
}
