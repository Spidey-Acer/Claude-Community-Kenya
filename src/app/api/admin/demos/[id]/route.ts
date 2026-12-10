import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { sendApplicationReviewEmail } from "@/lib/email"
import { ApplicationStatus } from "@/generated/prisma/client"

const reviewSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  reviewNotes: z.string().max(1000).optional(),
  displayOrder: z.number().int().min(0).optional(),
})

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const check = await checkApiPermission("demos", "view")
  if (!check.authorized) return check.response

  const { id } = await params
  const item = await prisma.demoRequest.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

  return NextResponse.json({ success: true, data: item })
}

export const PATCH = createHandler({
  resource: "demos",
  action: "approve",
  schema: reviewSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.demoRequest.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const updated = await prisma.demoRequest.update({
      where: { id: params.id },
      data: {
        status: body.status,
        reviewNotes: body.reviewNotes,
        displayOrder: body.displayOrder,
        reviewedBy: user.name,
        reviewedAt: new Date(),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: body.status === "APPROVED" ? "APPROVE" : "REJECT",
      entity: "DemoRequest",
      entityId: params.id,
      changes: { status: body.status },
      ...getRequestMetadata(request),
    })

    if (["APPROVED", "REJECTED"].includes(body.status)) {
      await sendApplicationReviewEmail({
        email: existing.email,
        name: existing.name,
        type: "demo",
        status: body.status === "APPROVED" ? "approved" : "rejected",
        notes: body.reviewNotes,
      }).catch(console.error)
    }

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler({
  resource: "demos",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.demoRequest.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    await prisma.demoRequest.delete({ where: { id: params.id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "DemoRequest",
      entityId: params.id,
      changes: undefined,
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Demo request deleted" })
  },
})
