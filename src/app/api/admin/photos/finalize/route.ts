import { NextRequest, NextResponse } from "next/server"
import sharp from "sharp"
import { GetObjectCommand } from "@aws-sdk/client-s3"
import { z } from "zod"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { deleteObject, r2Bucket, r2Client, variantKey } from "@/lib/gallery/r2"
import { GALLERY_CONTENT_TYPES, GALLERY_EXTENSIONS } from "@/lib/gallery/content-types"
import { sniffGalleryType } from "@/lib/gallery/sniff"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { generateAndUploadDerivatives } from "@/lib/gallery/derivatives"

/**
 * POST /api/admin/photos/finalize — turn an uploaded original into a usable
 * photo.
 *
 * Called once per photo after the browser's direct-to-R2 PUT succeeds. Reads
 * the original back out of R2, generates the thumb and full derivatives, and
 * sets storageKey — which is what flips the row from "pending" to visible,
 * since the gallery reader treats a null storageKey as not-on-R2.
 *
 * The file's first bytes decide what it is. An upload that is not an allowed
 * picture is removed at once, with its pending row.
 *
 * Deliberately one photo per request. Derivative generation is CPU-bound, and
 * batching a few hundred into one call is how you build something that works
 * for twenty photos and times out for three hundred. The client walks the list
 * with a small amount of concurrency instead.
 */

const NOT_A_PICTURE = "That file is not a JPEG, PNG, WebP, GIF, AVIF or HEIC picture, so it was not kept."
const HEIC_UNREADABLE =
  "This HEIC photo could not be processed, so it was not kept. Save or export it as a JPEG and upload that."

const bodySchema = z.object({
  photoId: z.string().min(1),
  contentType: z.enum(GALLERY_CONTENT_TYPES),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("photos", "create")
  if (!check.authorized) return check.response

  let parsed: z.infer<typeof bodySchema>
  try {
    parsed = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })
  }

  const photo = await prisma.meetupPhoto.findUnique({
    where: { id: parsed.photoId },
    select: { id: true, eventId: true, storageKey: true, url: true, event: { select: { slug: true } } },
  })
  if (!photo) {
    return NextResponse.json({ success: false, error: "Unknown photo" }, { status: 404 })
  }

  // Already processed. Doing it again could only rewrite or remove a live photo.
  if (photo.storageKey) {
    return NextResponse.json({ success: true, data: { photoId: photo.id } })
  }

  // Recomputed server-side rather than taken from the request: the key decides
  // where bytes are read and written, and a client-supplied path is a way to
  // read or overwrite objects outside this photo's album.
  const storageKey = photo.event?.slug
    ? `events/${photo.event.slug}/${photo.id}`
    : `community/${photo.id}`

  const ext = GALLERY_EXTENSIONS[parsed.contentType]
  const originalKey = variantKey(storageKey, "original", ext)

  try {
    const client = r2Client()
    const original = await client.send(
      new GetObjectCommand({ Bucket: r2Bucket(), Key: originalKey }),
    )
    if (!original.Body) throw new Error("Uploaded original not found in storage")

    const bytes = Buffer.from(await original.Body.transformToByteArray())
    const type = sniffGalleryType(bytes)
    const heic = type === "image/heic" || type === "image/heif"
    // HEIC depends on what the image library can decode, so try it first.
    const refusal = !type ? NOT_A_PICTURE : heic && !(await canDecode(bytes)) ? HEIC_UNREADABLE : null
    if (!type || refusal) {
      // Only a pending upload is removed. A record with its own address did
      // not come from this flow and is left alone.
      if (photo.url === "") {
        await deleteObject(originalKey)
        await prisma.meetupPhoto.deleteMany({ where: { id: photo.id, storageKey: null, url: "" } })
        await logAudit({
          userId: check.user.id,
          userName: check.user.name,
          userEmail: check.user.email,
          action: "DELETE",
          entity: "MeetupPhoto",
          entityId: photo.id,
          changes: { reason: "upload was not an allowed picture" },
          ...getRequestMetadata(request),
        })
      }
      return NextResponse.json({ success: false, error: refusal }, { status: 400 })
    }

    await generateAndUploadDerivatives(bytes, storageKey, ext, type)

    await prisma.meetupPhoto.update({
      where: { id: photo.id },
      // originalExt is kept alongside storageKey so a later delete can
      // address the original object exactly, without listing the bucket to
      // find an extension nothing else persists.
      data: { storageKey, originalExt: ext },
    })

    return NextResponse.json({ success: true, data: { photoId: photo.id } })
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Could not process the upload",
      },
      { status: 500 },
    )
  }
}

async function canDecode(bytes: Buffer): Promise<boolean> {
  try {
    await sharp(bytes).resize(1).toBuffer()
    return true
  } catch {
    return false
  }
}
