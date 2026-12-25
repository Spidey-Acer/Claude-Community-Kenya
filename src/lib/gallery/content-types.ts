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
