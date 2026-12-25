/**
 * POST   /api/admin/photos/hidden  { src }  hides a static site photo.
 * DELETE /api/admin/photos/hidden  { src }  shows it again.
 *
 * Who: photos:edit (ADMIN, SUPER_ADMIN). The machine service token also holds
 * photos:edit, but a hide is a person's decision and its audit entry needs a
 * person, so a Bearer request is refused with 403 before any check passes it.
 * `src` must be a path in the static photo registry, so nothing else can be
 * written to the table. Both calls are idempotent, audited with the acting
 * user and the path only, and revalidate every page so the change shows on
 * the next request.
 */
import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { hasBearerHeader, isServiceTokenRequest, logRefusedServiceKey } from "@/lib/service-token"
import { actorFrom } from "@/lib/admin/common"
import { cleanHiddenPhoto, setPhotoHidden } from "@/lib/admin/hidden-photos"

type Authorized = { user: { id: string; name: string; email: string } }

/** CSRF, then a signed-in person with photos:edit, then a known photo path. */
async function authorize(
  request: NextRequest,
): Promise<{ error: NextResponse } | (Authorized & { src: string })> {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return { error: csrfError }

  const authorization = request.headers.get("authorization")
  if (hasBearerHeader(authorization)) {
    if (!isServiceTokenRequest(authorization)) logRefusedServiceKey()
    return {
      error: NextResponse.json(
        { success: false, error: "Forbidden: hiding a photo needs a signed-in admin" },
        { status: 403 },
      ),
    }
  }

  const check = await checkApiPermission("photos", "edit")
  if (!check.authorized) return { error: check.response }
  if (!check.user.id) {
    return { error: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }) }
  }

  const parsed = cleanHiddenPhoto(await request.json().catch(() => null))
  if (!parsed.success) {
    return { error: NextResponse.json({ success: false, error: "Unknown photo" }, { status: 400 }) }
  }
  return { user: check.user, src: parsed.data.src }
}

async function change(request: NextRequest, hidden: boolean) {
  const result = await authorize(request)
  if ("error" in result) return result.error

  await setPhotoHidden(result.src, hidden, actorFrom(result.user, request), prisma)
  return NextResponse.json({ success: true, hidden })
}

export async function POST(request: NextRequest) {
  return change(request, true)
}

export async function DELETE(request: NextRequest) {
  return change(request, false)
}
