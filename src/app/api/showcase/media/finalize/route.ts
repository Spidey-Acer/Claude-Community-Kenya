import { randomUUID } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3"
import { z } from "zod"
import sharp from "@/lib/images/sharp"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { perMember, rateLimit, RateLimits } from "@/lib/rate-limit"
import { getSessionUserId } from "@/lib/auth-helpers"
import { deleteObject, isMissingObject, publicUrl, r2Bucket, r2Client } from "@/lib/gallery/r2"
import { finalMediaPrefix, isPendingMediaKey, sniffMediaKind, validateMediaSize, type MediaDescriptor } from "@/lib/showcase/media"

/**
 * POST /api/showcase/media/finalize — decide what an uploaded object actually is.
 *
 * The browser told us a content type at presign time and we signed against it,
 * but that claim is attacker-controlled. Here the first bytes of the stored
 * object decide the kind, the size is re-checked against the real object, and
 * only then does a media descriptor come back that the post can reference.
 *
 * Images are re-encoded through sharp, which both strips EXIF (location data
 * in a phone screenshot is a real leak) and gives us true dimensions.
 *
 * The member's upload address stays usable after this call, so what was checked
 * is written to a new key they were never given an address for, and the pending
 * object is deleted. Posts made before this keep their files under pending/.
 */

/** Enough to cover every signature we check. */
const SNIFF_BYTES = 64

const NOT_ALLOWED = "Unsupported file type, so the file was not kept. Use JPG, PNG, WEBP, GIF or MP4."

/** Content type to store a re-encoded image under, keyed by sharp's format name. */
const CONTENT_TYPE_BY_FORMAT: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
}

const bodySchema = z.object({
  key: z.string().min(1).max(300),
  alt: z.string().max(500).optional(),
})

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const userId = await getSessionUserId()
  if (!userId) {
    return NextResponse.json({ success: false, error: "Sign in to upload media." }, { status: 401 })
  }

  // Shares the per-member upload budget with presign (see SHOWCASE_UPLOAD).
  const rateLimitResult = await rateLimit(request, perMember(RateLimits.SHOWCASE_UPLOAD, userId))
  if (!rateLimitResult.success) {
    return NextResponse.json(
      { success: false, error: "Too many uploads. Please try again shortly." },
      { status: 429, headers: rateLimitResult.headers },
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerified: true, active: true },
  })
  if (!user?.active || !user.emailVerified) {
    return NextResponse.json(
      { success: false, error: "Verify your email address to upload media." },
      { status: 403 },
    )
  }

  let parsed: z.infer<typeof bodySchema>
  try {
    parsed = bodySchema.parse(await request.json())
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 })
  }

  // A member may only finalize their own pending uploads, by the exact key.
  // This route copies and deletes, so a key that storage could read as another
  // path ("..") must not get through.
  if (!isPendingMediaKey(parsed.key, userId)) {
    return NextResponse.json({ success: false, error: "Unknown upload" }, { status: 403 })
  }

  try {
    // Posts made before files moved on finalize still show their pending key.
    const shown = await prisma.communitySubmission.findFirst({
      where: { media: { array_contains: [{ key: parsed.key }] } },
      select: { id: true },
    })
    if (shown) {
      return NextResponse.json(
        { success: false, error: "That file is already on a post. Upload it again to reuse it." },
        { status: 409 },
      )
    }

    const client = r2Client()
    const Bucket = r2Bucket()

    // One read: the bytes whose kind is checked are the bytes decoded and
    // written back. A second read could return a different file.
    const object = await client
      .send(new GetObjectCommand({ Bucket, Key: parsed.key }))
      .catch((error: unknown) => {
        if (isMissingObject(error)) return null
        throw error
      })
    if (!object) {
      return NextResponse.json({ success: false, error: "Unknown upload" }, { status: 400 })
    }
    // Nothing allowed is larger than a demo video, so do not pull more.
    const declared = validateMediaSize("mp4", object.ContentLength ?? 1)
    if (!declared.ok) {
      return NextResponse.json({ success: false, error: declared.error }, { status: 400 })
    }
    const buffer = Buffer.from(await object.Body!.transformToByteArray())

    const kind = sniffMediaKind(buffer.subarray(0, SNIFF_BYTES))
    if (!kind) {
      await deleteObject(parsed.key)
      return NextResponse.json({ success: false, error: NOT_ALLOWED }, { status: 400 })
    }

    const sizeCheck = validateMediaSize(kind, buffer.length)
    if (!sizeCheck.ok) {
      return NextResponse.json({ success: false, error: sizeCheck.error }, { status: 400 })
    }

    let width = 0
    let height = 0
    let body: Buffer = buffer
    let contentType = kind === "gif" ? "image/gif" : "video/mp4"

    if (kind === "image") {
      // Re-encode and write back over the original. sharp drops all metadata
      // unless asked to keep it, so this is what actually strips EXIF — reading
      // `.metadata()` alone would leave the GPS coordinates in a phone photo
      // sitting on a public URL. `.rotate()` first bakes the EXIF orientation
      // into the pixels, otherwise portrait shots come back sideways once the
      // orientation tag is gone.
      const { data, info } = await sharp(buffer)
        .rotate()
        .toBuffer({ resolveWithObject: true })

      const encodedType = CONTENT_TYPE_BY_FORMAT[info.format]
      if (!encodedType) {
        await deleteObject(parsed.key)
        return NextResponse.json({ success: false, error: NOT_ALLOWED }, { status: 400 })
      }

      body = data
      contentType = encodedType
      // Dimensions come from the re-encoded output, not the original: a 90°
      // orientation tag swaps them.
      width = info.width
      height = info.height
    }

    const key = `${finalMediaPrefix(userId)}${randomUUID()}`
    await client.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }))
    // Nothing can point at the pending object now, so a failure here only
    // leaves an unused file behind.
    await deleteObject(parsed.key).catch(() => console.error("[SHOWCASE] Pending upload not deleted"))

    const media: MediaDescriptor = {
      key,
      url: publicUrl(key),
      width,
      height,
      kind,
      alt: parsed.alt,
    }

    return NextResponse.json({ success: true, data: { media } }, { status: 200 })
  } catch (error) {
    console.error("[SHOWCASE] Failed to finalize media:", error)
    return NextResponse.json(
      { success: false, error: "Could not process that upload. Please try again." },
      { status: 500 },
    )
  }
}
