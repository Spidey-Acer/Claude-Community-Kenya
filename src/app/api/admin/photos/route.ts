import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { hasBearerHeader } from "@/lib/service-token"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { actorFrom } from "@/lib/admin/common"
import { cleanPhotoCreate, createPhoto } from "@/lib/admin/photos"

/**
 * GET /api/admin/photos — List all photos with event relation, ordered by [order asc, createdAt desc].
 */
export async function GET() {
  const check = await checkApiPermission("photos", "view")
  if (!check.authorized) return check.response

  const photos = await prisma.meetupPhoto.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
    include: { event: { select: { id: true, title: true } } },
  })
  return NextResponse.json({ success: true, data: photos })
}

/**
 * POST /api/admin/photos — Create a single photo record from JSON body.
 */
export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("photos", "create")
  if (!check.authorized) return check.response
  // A record takes any URL, and no tool calls this: the key uploads through presign.
  if (hasBearerHeader(request.headers.get("authorization"))) {
    return NextResponse.json({ success: false, error: "Forbidden: this needs a signed-in admin" }, { status: 403 })
  }

  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 }) }

  const parsed = cleanPhotoCreate(body)
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Validation failed", details: parsed.error.issues }, { status: 400 })
  }

  const { record } = await createPhoto(parsed.data, actorFrom(check.user, request), prisma)
  return NextResponse.json({ success: true, data: record }, { status: 201 })
}
