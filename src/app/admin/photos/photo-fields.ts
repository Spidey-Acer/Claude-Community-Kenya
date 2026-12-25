/** Photo form rules shared by the upload and edit screens. */
import { GALLERY_CONTENT_TYPES } from "@/lib/gallery/content-types"

const EAT_MS = 3 * 60 * 60 * 1000

/** A stored instant as a datetime-local value, in Nairobi time. */
export function toNairobiInput(stored: Date | string | null): string {
  return stored ? new Date(new Date(stored).getTime() + EAT_MS).toISOString().slice(0, 16) : ""
}

/**
 * takenAt for the PATCH body: undefined when the box was not touched (the box
 * holds no seconds, so sending it back would drop them), null when cleared.
 */
export function takenAtForSave(input: string, initial: string): string | null | undefined {
  if (input === initial) return undefined
  return input ? new Date(`${input}:00+03:00`).toISOString() : null
}

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024

type Allowed = (typeof GALLERY_CONTENT_TYPES)[number]
const isAllowed = (type: string): type is Allowed => (GALLERY_CONTENT_TYPES as readonly string[]).includes(type)

/** The type to declare. Browsers often give HEIC files none, so the name decides then. */
export function photoType(file: { name: string; type: string }): Allowed | null {
  if (file.type) return isAllowed(file.type) ? file.type : null
  const ext = file.name.split(".").pop()?.toLowerCase()
  const byName = `image/${ext === "jpg" ? "jpeg" : ext}`
  return isAllowed(byName) ? byName : null
}

/** Why a picked file cannot be uploaded, or null. */
export function refusal(file: { name: string; type: string; size: number }): string | null {
  if (!photoType(file)) return "Not a JPEG, PNG, WebP, GIF, AVIF or HEIC picture."
  if (file.size > MAX_PHOTO_BYTES) return "Over 25 MB."
  return file.size === 0 ? "The file is empty." : null
}
