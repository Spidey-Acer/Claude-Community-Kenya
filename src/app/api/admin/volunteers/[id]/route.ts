import { NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { sendApplicationReviewEmail } from "@/lib/email"
import { ApplicationStatus } from "@/generated/prisma/client"

const reviewSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  reviewNotes: z.string().max(1000).optional(),
})

export const GET = createHandler({
  resource: "volunteers",
  action: "view",
  handler: async ({ params }) => {
    const item = await prisma.volunteerApplication.findUnique({ where: { id: params.id } })
    if (!item) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    return NextResponse.json({ success: true, data: item })
  },
})

export const PATCH = createHandler({
  resource: "volunteers",
  action: "approve",
  schema: reviewSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.volunteerApplication.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const updated = await prisma.volunteerApplication.update({
      where: { id: params.id },
      data: {
        status: body.status,
        reviewNotes: body.reviewNotes,
        reviewedBy: user.name,
        reviewedAt: new Date(),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: body.status === "APPROVED" ? "APPROVE" : "REJECT",
      entity: "VolunteerApplication",
      entityId: params.id,
      changes: { status: body.status },
      ...getRequestMetadata(request),
    })

    if (["APPROVED", "REJECTED"].includes(body.status)) {
      await sendApplicationReviewEmail({
        email: existing.email,
        name: existing.name,
        type: "volunteer",
        status: body.status === "APPROVED" ? "approved" : "rejected",
        notes: body.reviewNotes,
      })
    }

    return NextResponse.json({ success: true, data: updated })
  },
})
