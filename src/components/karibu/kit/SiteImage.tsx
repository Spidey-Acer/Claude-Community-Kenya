"use client";

import Image, { type ImageProps } from "next/image";
import { useState, type ReactNode } from "react";
import { normalizedImagePath, staticPhotoPath } from "../photos";
import { BrandPattern } from "./BrandPattern";

type Props = Omit<ImageProps, "src" | "onError"> & {
  src?: string | null;
  fallback?: ReactNode;
  /** Only for sources already filtered by loadPublicPhotos or getGalleryPhotos. */
  filteredPhoto?: boolean;
};

// Keep arbitrary URL fields out of the static photo registry. Only accept
// site paths or HTTPS images, never a nested optimizer URL.
export function imageSource(src: string | null | undefined, filteredPhoto = false): string | null {
  const value = src?.trim();
  if (!value || !/^(?:\/(?!\/)|https:\/\/)/.test(value) || /[\r\n\t\\]/.test(value)) return null;
  try {
    const url = new URL(value, "https://www.claudekenya.org");
    const path = normalizedImagePath(url);
    if (url.username || url.password || path.startsWith("/_next/") || path.includes("%") || /%5c/i.test(url.pathname)) return null;
    // This checks the requested path. Only file deletion can also revoke a separate proxy copy.
    if (!filteredPhoto && staticPhotoPath(value)) return null;
    return value;
  } catch {
    return null;
  }
}

/** Place inside a sized, positioned frame. A failed request never changes its footprint. */
export function SiteImage({ src, alt, fallback, filteredPhoto, ...props }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = imageSource(src, filteredPhoto);
  if (!url || failed === url) return fallback ?? <BrandPattern seed={alt} />;

  // The existing judge roster and article Markdown accept arbitrary hosts.
  // Keep such requests in the browser, outside the Next image proxy.
  const direct = url.startsWith("https:") &&
    !/^https:\/\/(?:media\.claudekenya\.org\/|wqjtoljjntwvtxfbyfgw\.supabase\.co\/storage\/v1\/object\/public\/|[\w-]+\.giphy\.com\/)/.test(url);
  return (
    <Image
      {...props}
      src={url}
      alt={alt}
      unoptimized={direct || props.unoptimized}
      onError={() => setFailed(url)}
    />
  );
}
