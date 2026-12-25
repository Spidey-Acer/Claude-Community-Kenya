import type { GALLERY_CONTENT_TYPES } from "@/lib/gallery/content-types"

type GalleryType = (typeof GALLERY_CONTENT_TYPES)[number]

/**
 * Which allowed picture a file is, decided by its first bytes, or null. The
 * declared type and the file name are whatever the sender chose to say.
 */
export function sniffGalleryType(bytes: Uint8Array): GalleryType | null {
  const head = String.fromCharCode(...bytes.subarray(0, 12))
  if (head.startsWith("\xff\xd8\xff")) return "image/jpeg"
  if (head.startsWith("\x89PNG\r\n\x1a\n")) return "image/png"
  if (head.startsWith("GIF87a") || head.startsWith("GIF89a")) return "image/gif"
  if (head.startsWith("RIFF") && head.slice(8) === "WEBP") return "image/webp"
  // HEIF family: a box size, "ftyp", then the brand.
  if (head.slice(4, 8) !== "ftyp") return null
  const brand = head.slice(8)
  if (brand === "avif" || brand === "avis") return "image/avif"
  if (["heic", "heix", "heim", "heis", "hevc", "hevx"].includes(brand)) return "image/heic"
  if (brand === "mif1" || brand === "msf1") return "image/heif"
  return null
}
