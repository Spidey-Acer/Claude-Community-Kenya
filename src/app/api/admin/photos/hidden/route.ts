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
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { withCsrfProtection } from "@/lib/csrf"
import { hasBearerHeader, isServiceTokenRequest, logRefusedServiceKey } from "@/lib/service-token"
import { isPublicStaticPhoto } from "@/lib/hidden-photos"

const bodySchema = z.object({
  src: z.string().refine(isPublicStaticPhoto, { message: "Not a site photo" }),
})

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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return { error: NextResponse.json({ success: false, error: "Unknown photo" }, { status: 400 }) }
  }
  return { user: check.user, src: parsed.data.src }
}

/** Audit with the acting user and the path, then refresh every public page. */
async function recordChange(request: NextRequest, user: Authorized["user"], src: string, hidden: boolean) {
  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "HiddenPhoto",
    entityId: src,
    changes: { hidden },
    ...getRequestMetadata(request),
  })
  revalidatePath("/", "layout")
}

export async function POST(request: NextRequest) {
  const result = await authorize(request)
  if ("error" in result) return result.error

  await prisma.hiddenPhoto.upsert({
    where: { src: result.src },
    create: { src: result.src },
    update: {},
  })
  await recordChange(request, result.user, result.src, true)
  return NextResponse.json({ success: true, hidden: true })
}

export async function DELETE(request: NextRequest) {
  const result = await authorize(request)
  if ("error" in result) return result.error

  await prisma.hiddenPhoto.deleteMany({ where: { src: result.src } })
  await recordChange(request, result.user, result.src, false)
  return NextResponse.json({ success: true, hidden: false })
}
