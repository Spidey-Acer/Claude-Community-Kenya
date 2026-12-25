import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { actorFrom } from "@/lib/admin/common"
import { cleanPhotoUpdate, updatePhoto, deletePhoto } from "@/lib/admin/photos"

/**
 * GET /api/admin/photos/[id] — Fetch a single photo with its event relation.
 */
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

/**
 * PATCH /api/admin/photos/[id] — Update photo metadata fields.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("photos", "edit")
  if (!check.authorized) return check.response

  const { id } = await params

  let body: unknown
  try { body = await request.json() }
  catch { return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 }) }

  const parsed = cleanPhotoUpdate(body)
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Validation failed", details: parsed.error.issues }, { status: 400 })
  }

  const { record } = await updatePhoto(id, parsed.data, actorFrom(check.user, request), prisma)
  return NextResponse.json({ success: true, data: record })
}

/**
 * DELETE /api/admin/photos/[id] — See deletePhoto in src/lib/admin/photos.ts.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = withCsrfProtection(_req)
  if (csrfError) return csrfError

  const check = await checkApiPermission("photos", "delete")
  if (!check.authorized) return check.response

  const { id } = await params
  const result = await deletePhoto(id, actorFrom(check.user, _req), prisma)
  if (!result.ok) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true })
}
