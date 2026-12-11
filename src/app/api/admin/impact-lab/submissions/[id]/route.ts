import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"

const updateSchema = z.object({
  status: z.enum(["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"]),
})

export const PATCH = createHandler<typeof updateSchema, { id: string }>({
  resource: "impact-lab",
  action: "edit",
  schema: updateSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.impactLabSubmission.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
    }

    const updated = await prisma.impactLabSubmission.update({
      where: { id: params.id },
      data: { status: body.status },
      select: { id: true, status: true },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ImpactLabSubmission",
      entityId: params.id,
      changes: { status: body.status },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
