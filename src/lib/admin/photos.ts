/** The rules for creating, editing and deleting photos. See ./common. */
import { z } from "zod"
import { deleteImage } from "@/lib/supabase"
import { deleteObject, deletePhotoObjects } from "@/lib/gallery/r2"
import { zodSanitizeString, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"
import type { MeetupPhoto } from "@/generated/prisma/client"
import { recordAudit, wellFormed, type Actor, type AdminOptions, type Db, type NotFound, type Saved } from "./common"

const createSchema = z.object({
  url: z.string().url().transform(zodSanitizeUrl),
  thumbnailUrl: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  alt: z.string().max(500).optional().nullable().transform(v => v ? zodSanitizeMultilineText(500)(v) : null),
  caption: z.string().max(1000).optional().nullable().transform(v => v ? zodSanitizeMultilineText(1000)(v) : null),
  photographer: z.string().max(100).optional().nullable().transform(v => v ? zodSanitizeString(v) : null),
  eventId: z.string().optional().nullable(),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  takenAt: z.string().datetime().optional().nullable().transform(v => v ? new Date(v) : null),
})

/** For an edit: left out stays left out (Prisma skips it); null or "" clears. */
function clearable(schema: z.ZodString, clean: (value: string) => string) {
  return z
    .preprocess(v => (v === "" ? null : v), schema.nullable().optional())
    .transform(v => (v ? clean(v) : v))
    .optional()
}

const updateSchema = z.object({
  url: z.string().url().transform(zodSanitizeUrl).optional(),
  thumbnailUrl: clearable(z.string().url(), zodSanitizeUrl),
  alt: clearable(z.string().max(500), zodSanitizeMultilineText(500)),
  caption: clearable(z.string().max(1000), zodSanitizeMultilineText(1000)),
  photographer: clearable(z.string().max(100), zodSanitizeString),
  // Not nullable: /gallery is purely an index of event albums, so clearing a
  // photo's event via edit would make it invisible on every page — the same
  // silently-swallowed photo the upload form closed off. Optional so
  // metadata-only PATCHes that don't touch the event still work.
  eventId: z.string().min(1).optional(),
  featured: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  takenAt: z
    .preprocess(v => (v === "" ? null : v), z.string().datetime().nullable().optional())
    .transform(v => (v ? new Date(v) : v))
    .optional(),
})

export type PhotoCreateValues = z.output<typeof createSchema>
export type PhotoUpdateValues = z.output<typeof updateSchema>

/** `data` holds exactly what createPhoto saves. */
export const cleanPhotoCreate = (body: unknown) => createSchema.transform(wellFormed).safeParse(body)
/** `data` holds exactly what updatePhoto saves. */
export const cleanPhotoUpdate = (body: unknown) => updateSchema.transform(wellFormed).safeParse(body)

/** Writes no audit entry. */
export async function createPhoto(values: PhotoCreateValues, _actor: Actor, db: Db): Promise<Saved<MeetupPhoto>> {
  return { ok: true, record: await db.meetupPhoto.create({ data: values }) }
}

/** Writes no audit entry. An unknown id throws. */
export async function updatePhoto(
  id: string,
  values: PhotoUpdateValues,
  _actor: Actor,
  db: Db,
): Promise<Saved<MeetupPhoto>> {
  return { ok: true, record: await db.meetupPhoto.update({ where: { id }, data: values }) }
}

/**
 * Remove the photo from storage then delete the DB record.
 * Storage cleanup failure is logged and does not block the DB delete.
 *
 * R2-backed rows (storageKey set) store an empty `url` — presign creates the
 * row before upload and finalize never touches `url` — so the legacy
 * Supabase `deleteImage(photo.url)` call is a no-op for them. Those rows
 * delete their three R2 objects (original/full/thumb) directly instead.
 *
 * If the photo belonged to an album with a pre-generated "download all" zip,
 * that zip is deleted and the event's bundle fields cleared. Without this, a
 * photo removed via a takedown request would keep shipping inside the
 * already-built zip until the nightly rebuild sweep next reached this album —
 * which defeats the takedown this feature exists to honour. Clearing
 * `bundleKey` also hides the download button (`KaribuAlbum` only renders it
 * when a bundle URL is present) until a fresh zip is built.
 *
 * The storage removals cannot be undone, so they stay done if a caller's
 * transaction rolls back.
 */
export async function deletePhoto(
  id: string,
  actor: Actor,
  db: Db,
  options: AdminOptions = {},
): Promise<{ ok: true } | NotFound> {
  const photo = await db.meetupPhoto.findUnique({
    where: { id },
    select: { url: true, storageKey: true, originalExt: true, eventId: true },
  })
  if (!photo) return { ok: false, reason: "not_found" }

  try {
    if (photo.storageKey) {
      await deletePhotoObjects(photo.storageKey, photo.originalExt)
    } else {
      await deleteImage(photo.url)
    }
  } catch (err) {
    // Non-fatal: log and continue so the DB record is always cleaned up
    process.stderr.write(`[photos/delete] storage cleanup failed for ${id}: ${String(err)}\n`)
  }

  await db.meetupPhoto.delete({ where: { id } })

  // The id only: no caption, alt text or photographer name outlives the photo.
  await recordAudit(actor, { action: "DELETE", entity: "MeetupPhoto", entityId: id }, db, options)

  if (photo.storageKey && photo.eventId) {
    const event = await db.event.findUnique({
      where: { id: photo.eventId },
      select: { bundleKey: true },
    })
    if (event?.bundleKey) {
      try {
        await deleteObject(event.bundleKey)
      } catch (err) {
        process.stderr.write(`[photos/delete] bundle cleanup failed for ${event.bundleKey}: ${String(err)}\n`)
      }
      await db.event.update({
        where: { id: photo.eventId },
        data: { bundleKey: null, bundleBytes: null, bundleGeneratedAt: null },
      })
    }
  }

  return { ok: true }
}
