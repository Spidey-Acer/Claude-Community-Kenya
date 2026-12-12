import { NextResponse } from "next/server"
import { z } from "zod"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"

const resolveSchema = z.object({
  status: z.enum(["ACTIONED", "DISMISSED"]),
})

export const PATCH = createHandler({
  resource: "reports",
  action: "edit",
  schema: resolveSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.contentReport.findUnique({ where: { id: params.id } })
    if (!existing) return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })

    const updated = await prisma.contentReport.update({
      where: { id: params.id },
      data: {
        status: body.status,
        reviewedBy: user.id,
        reviewedAt: new Date(),
      },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ContentReport",
      entityId: params.id,
      changes: { status: body.status },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
