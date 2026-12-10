import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { deleteByUrl } from "@/lib/gallery/r2"
import { deleteObject, deletePhotoObjects } from "@/lib/gallery/r2"
import { createHandler } from "@/lib/api-handler"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { zodSanitizeString, zodSanitizeUrl, zodSanitizeMultilineText } from "@/lib/input-sanitization"

const updateSchema = z.object({
  url: z.string().url().transform(zodSanitizeUrl).optional(),
  thumbnailUrl: z.string().url().optional().nullable().transform(v => v ? zodSanitizeUrl(v) : null),
  alt: z.string().max(500).optional().nullable().transform(v => v ? zodSanitizeMultilineText(500)(v) : null),
  caption: z.string().max(1000).optional().nullable().transform(v => v ? zodSanitizeMultilineText(1000)(v) : null),
  photographer: z.string().max(100).optional().nullable().transform(v => v ? zodSanitizeString(v) : null),
  // Not nullable: /gallery is purely an index of event albums, so clearing a
  // photo's event via edit would make it invisible on every page — the same
  // silently-swallowed photo the upload form closed off. Optional so
  // metadata-only PATCHes that don't touch the event still work.
  eventId: z.string().min(1).optional(),
  featured: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
  takenAt: z.string().datetime().optional().nullable().transform(v => v ? new Date(v) : null),
})

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const check = await checkApiPermission("photos", "view")
  if (!check.authorized) return check.response

  const { id } = await params
  const photo = await prisma.meetupPhoto.findUnique({
    where: { id },
    include: { event: { select: { id: true, title: true } } },
  })
  if (!photo) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: photo })
}

export const PATCH = createHandler({
  resource: "photos",
  action: "edit",
  schema: updateSchema,
  handler: async ({ params, body }) => {
    const photo = await prisma.meetupPhoto.update({ where: { id: params.id }, data: body })
    return NextResponse.json({ success: true, data: photo })
  },
})

/**
 * DELETE /api/admin/photos/[id] — Remove the photo from storage then delete the DB record.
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
 */
export const DELETE = createHandler({
  resource: "photos",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const photo = await prisma.meetupPhoto.findUnique({
      where: { id: params.id },
      select: { url: true, storageKey: true, originalExt: true, eventId: true },
    })
    if (!photo) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    try {
      if (photo.storageKey) {
        await deletePhotoObjects(photo.storageKey, photo.originalExt)
      } else {
        await deleteByUrl(photo.url)
      }
    } catch (err) {
      process.stderr.write(`[photos/delete] storage cleanup failed for ${params.id}: ${String(err)}\n`)
    }

    await prisma.meetupPhoto.delete({ where: { id: params.id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "MeetupPhoto",
      entityId: params.id,
      ...getRequestMetadata(request),
    })

    if (photo.storageKey && photo.eventId) {
      const event = await prisma.event.findUnique({
        where: { id: photo.eventId },
        select: { bundleKey: true },
      })
      if (event?.bundleKey) {
        try {
          await deleteObject(event.bundleKey)
        } catch (err) {
          process.stderr.write(`[photos/delete] bundle cleanup failed for ${event.bundleKey}: ${String(err)}\n`)
        }
        await prisma.event.update({
          where: { id: photo.eventId },
          data: { bundleKey: null, bundleBytes: null, bundleGeneratedAt: null },
        })
      }
    }

    return NextResponse.json({ success: true })
  },
})
