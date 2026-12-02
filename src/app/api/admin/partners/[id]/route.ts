// PATCH  /api/admin/partners/[id] — move a partner application between
//        new / shortlisted / locked / declined, and keep private notes.
// DELETE /api/admin/partners/[id] — remove an application outright (for a
//        data-removal request or spam). SUPER_ADMIN only.
//
// Status changes send no email: telling an organisation it was picked or
// declined is a human conversation, and Lab dates cannot be promised before
// Anthropic approves the Lab.

import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { partnerReviewSchema } from "@/lib/impact-lab/partner-application"

type Params = { params: Promise<{ id: string }> }

// A fresh response each time: a Response body can only be read once.
function notFound() {
  return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("partners", "edit")
  if (!check.authorized) return check.response

  const { id } = await params

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 })
  }

  const validation = partnerReviewSchema.safeParse(body)
  if (!validation.success) {
    return NextResponse.json(
      { success: false, error: validation.error.issues[0]?.message ?? "Validation failed" },
      { status: 400 }
    )
  }

  const existing = await prisma.impactLabPartnerApplication.findUnique({
    where: { id },
    select: { id: true, status: true },
  })
  if (!existing) return notFound()

  const { status, adminNotes } = validation.data
  const statusChanged = status !== undefined && status !== existing.status

  try {
    const updated = await prisma.impactLabPartnerApplication.update({
      where: { id },
      data: {
        ...(status !== undefined ? { status } : {}),
        // An emptied notes box clears the notes rather than storing "".
        ...(adminNotes !== undefined ? { adminNotes: adminNotes || null } : {}),
        ...(statusChanged ? { reviewedBy: check.user.name, reviewedAt: new Date() } : {}),
      },
      select: { id: true, status: true, adminNotes: true, reviewedBy: true, reviewedAt: true },
    })

    await logAudit({
      userId: check.user.id,
      userName: check.user.name,
      userEmail: check.user.email,
      action: "UPDATE",
      entity: "ImpactLabPartnerApplication",
      entityId: id,
      // Status only: notes can hold contact details and stay out of the log.
      changes: statusChanged ? { status: { from: existing.status, to: status } } : { notes: "edited" },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error("[ADMIN_PARTNERS] Update failed:", error instanceof Error ? error.message : error)
    return NextResponse.json({ success: false, error: "Could not save. Please try again." }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const check = await checkApiPermission("partners", "delete")
  if (!check.authorized) return check.response

  const { id } = await params

  try {
    const deleted = await prisma.impactLabPartnerApplication.deleteMany({ where: { id } })
    if (deleted.count === 0) return notFound()
  } catch (error) {
    console.error("[ADMIN_PARTNERS] Delete failed:", error instanceof Error ? error.message : error)
    return NextResponse.json({ success: false, error: "Could not delete. Please try again." }, { status: 500 })
  }

  await logAudit({
    userId: check.user.id,
    userName: check.user.name,
    userEmail: check.user.email,
    action: "DELETE",
    entity: "ImpactLabPartnerApplication",
    entityId: id,
    ...getRequestMetadata(request),
  })

  return NextResponse.json({ success: true })
}
