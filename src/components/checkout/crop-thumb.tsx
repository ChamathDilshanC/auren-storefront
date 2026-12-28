/**
 * @file crop-thumb.tsx
 * @description React version of the lookbook's crop thumbnail: a zoomed region of the look image
 * centred on the product's hotspot, so the checkout needs no extra product photos.
 * @author ChamathDilshanC
 * @created 2026-12-28
 * @lastModified 2026-12-28
 * @module storefront/components/checkout
 */

import { cropStyle } from "@/lib/lookbook/crop";
import { cn } from "@/lib/utils";

/** Props of {@link CropThumb}. */
export interface CropThumbProps {
  src: string;
  /** Hotspot position as fractions of the image. */
  x: number;
  y: number;
  /** Magnification relative to the thumbnail width. */
  zoom: number;
  className?: string;
}

/**
 * A decorative product thumbnail cropped from the look image (same maths as `createCrop`).
 * @param props - Image, focus point, zoom and size classes.
 * @returns The thumbnail.
 */
export function CropThumb({ src, x, y, zoom, className }: CropThumbProps) {
  const style = cropStyle(x, y, zoom);
  return (
    <div className={cn("relative overflow-hidden bg-[radial-gradient(#ebebeb,#dcdcdc)]", className)}>
      {/* The look images come from the admin's storage (any https host), so next/image's host
          allowlist does not apply; the crop needs the raw <img> to transform freely. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        className="absolute top-1/2 left-1/2 block h-auto max-w-none"
        style={{ width: style.width, transform: style.transform }}
      />
    </div>
  );
}
