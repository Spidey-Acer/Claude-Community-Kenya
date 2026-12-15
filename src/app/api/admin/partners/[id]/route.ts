/**
 * PATCH  /api/admin/partners/[id]: change a partner application's status
 *        (new / contacted / accepted / declined) or its private notes.
 *        Admins and super admins.
 * DELETE /api/admin/partners/[id]: delete an application, for a deletion
 *        request or spam. Super admin only.
 *
 * CSRF is checked first, then the `partners` permission. A status change
 * stamps statusChangedAt (retention counts from it) and who made it, and is
 * the only thing the audit log records: notes can hold contact details, so a
 * notes-only save writes no audit entry. A status change sends no email:
 * telling an organisation it was chosen is a human conversation, and Anthropic
 * still approves the Lab.
 */

import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { partnerErrorTag as errorTag, partnerReviewSchema } from "@/lib/impact-lab/partner-application"

type Params = { params: Promise<{ id: string }> }

const ENTITY = "ImpactLabPartnerApplication"
const LOG = "[ADMIN_PARTNERS]"
/** statusChangedBy is VarChar(100). */
const NAME_MAX = 100

function fail(status: number, error: string) {
  return NextResponse.json({ success: false, error }, { status })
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
    return fail(400, "Invalid request body")
  }

  const validation = partnerReviewSchema.safeParse(body)
  if (!validation.success) return fail(400, "Send a known status or notes, and nothing else.")

  try {
    const existing = await prisma.impactLabPartnerApplication.findUnique({
      where: { id },
      select: { id: true, status: true },
    })
    if (!existing) return fail(404, "Not found")

    const { status, adminNotes } = validation.data
    const statusChanged = status !== undefined && status !== existing.status

    const updated = await prisma.impactLabPartnerApplication.update({
      where: { id },
      data: {
        ...(statusChanged
          ? {
              status,
              statusChangedAt: new Date(),
              statusChangedBy: (check.user.name || check.user.email || check.user.id).slice(0, NAME_MAX),
            }
          : {}),
        // An emptied notes box clears the notes rather than storing "".
        ...(adminNotes !== undefined ? { adminNotes: adminNotes || null } : {}),
      },
      select: { id: true, status: true, statusChangedAt: true, statusChangedBy: true, adminNotes: true },
    })

    if (statusChanged) {
      await logAudit({
        userId: check.user.id,
        userName: check.user.name,
        userEmail: check.user.email,
        action: "UPDATE",
        entity: ENTITY,
        entityId: id,
        changes: { status: { from: existing.status, to: status } },
        ...getRequestMetadata(request),
      })
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error(`${LOG} Update failed:`, errorTag(error))
    return fail(500, "Could not save. Please try again.")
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
    if (deleted.count === 0) return fail(404, "Not found")
  } catch (error) {
    console.error(`${LOG} Delete failed:`, errorTag(error))
    return fail(500, "Could not delete. Please try again.")
  }

  await logAudit({
    userId: check.user.id,
    userName: check.user.name,
    userEmail: check.user.email,
    action: "DELETE",
    entity: ENTITY,
    entityId: id,
    ...getRequestMetadata(request),
  })

  return NextResponse.json({ success: true })
}
