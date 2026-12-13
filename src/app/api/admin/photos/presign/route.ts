import { NextResponse } from "next/server"
import { PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { createHandler } from "@/lib/api-handler"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { buildStorageKey, r2Bucket, r2Client, variantKey } from "@/lib/gallery/r2"
import { extensionOf } from "@/lib/gallery/derivatives"

/**
 * POST /api/admin/photos/presign — mint direct-to-R2 upload URLs.
 *
 * The streaming route this replaces pushed every byte through the function:
 * capped at 10 files of 5 MB, and a hackathon shoot is a few hundred photos.
 * Raising those caps only moves the wall — the request body limit and the
 * function timeout are still in the path, and you are paying compute to act as
 * a pipe.
 *
 * Here the browser PUTs each original straight to R2 against a short-lived
 * signed URL, then posts metadata separately. Batch size stops being a
 * function-limit question.
 *
 * The row is created here, before the upload, because the row id *is* the
 * object id — that is what keeps a key derivable from a record and back. A row
 * whose upload never completes is visible and cleanable; an object with no row
 * is invisible and bills forever.
 */

const MAX_FILES = 200
const MAX_FILE_SIZE = 25 * 1024 * 1024
const URL_TTL_SECONDS = 900

const bodySchema = z.object({
  eventId: z.string().min(1),
  photographer: z.string().max(120).nullable().optional(),
  featured: z.boolean().optional(),
  files: z
    .array(
      z.object({
        fileName: z.string().min(1).max(255),
        contentType: z.string().regex(/^image\//, "Only image uploads are allowed"),
        size: z.number().int().positive().max(MAX_FILE_SIZE),
        alt: z.string().max(500).optional(),
        caption: z.string().max(500).optional(),
      }),
    )
    .min(1)
    .max(MAX_FILES),
})

export const POST = createHandler({
  resource: "photos",
  action: "create",
  schema: bodySchema,
  handler: async ({ request, user, body }) => {
    const { eventId, photographer = null, featured = false, files } = body

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { slug: true },
    })
    if (!event) {
      return NextResponse.json({ success: false, error: "Unknown eventId" }, { status: 400 })
    }
    const eventSlug = event.slug

    const client = r2Client()
    const Bucket = r2Bucket()

    const uploads = await Promise.all(
      files.map(async (f) => {
        const photo = await prisma.meetupPhoto.create({
          data: {
            url: "",
            thumbnailUrl: null,
            alt: f.alt ?? null,
            caption: f.caption || null,
            photographer,
            eventId,
            featured,
          },
        })

        const storageKey = buildStorageKey(eventSlug, photo.id)
        const ext = extensionOf(f.fileName)
        const originalKey = variantKey(storageKey, "original", ext)

        const uploadUrl = await getSignedUrl(
          client,
          new PutObjectCommand({ Bucket, Key: originalKey, ContentType: f.contentType }),
          { expiresIn: URL_TTL_SECONDS },
        )

        return {
          photoId: photo.id,
          fileName: f.fileName,
          uploadUrl,
          contentType: f.contentType,
          storageKey,
          ext,
        }
      }),
    )

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "Photo",
      changes: { eventId, count: uploads.length },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: { uploads } }, { status: 201 })
  },
})
