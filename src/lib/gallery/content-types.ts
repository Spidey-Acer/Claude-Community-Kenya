/**
 * Picture types a gallery upload may declare. SVG is left out on purpose: it
 * can carry script. HEIC and HEIF are listed so phone uploads behave as before.
 */
export const GALLERY_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
] as const

/** The stored original's ending, taken from the checked type and nothing else. */
export const GALLERY_EXTENSIONS: Record<(typeof GALLERY_CONTENT_TYPES)[number], string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/heic": "heic",
  "image/heif": "heif",
}
