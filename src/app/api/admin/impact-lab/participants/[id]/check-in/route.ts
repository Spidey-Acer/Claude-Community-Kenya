import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"

const checkInBodySchema = z.object({ checkedIn: z.boolean() })

export const PATCH = createHandler<typeof checkInBodySchema, { id: string }>({
  resource: "impact-lab",
  action: "edit",
  schema: checkInBodySchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.impactLabParticipant.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
    }

    const updated = await prisma.impactLabParticipant.update({
      where: { id: params.id },
      data: body.checkedIn
        ? { checkedInAt: new Date(), checkedInBy: user.email }
        : { checkedInAt: null, checkedInBy: null },
    })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ImpactLabParticipant",
      entityId: params.id,
      changes: { checkedIn: body.checkedIn },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})
