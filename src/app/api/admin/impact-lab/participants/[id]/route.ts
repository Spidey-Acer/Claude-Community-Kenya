import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"
import { participantUpdateSchema } from "@/lib/impact-lab/teams/participant-schema"

export const PATCH = createHandler<typeof participantUpdateSchema, { id: string }>({
  resource: "impact-lab",
  action: "edit",
  schema: participantUpdateSchema,
  handler: async ({ request, user, params, body }) => {
    const existing = await prisma.impactLabParticipant.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
    }

    if (body.email && body.email !== existing.email) {
      const clash = await prisma.impactLabParticipant.findUnique({
        where: { cohort_email: { cohort: existing.cohort, email: body.email } },
      })
      if (clash) {
        return NextResponse.json(
          { success: false, error: "Another participant in this cohort already uses that email." },
          { status: 409 }
        )
      }
    }

    let updated
    try {
      updated = await prisma.impactLabParticipant.update({
        where: { id: params.id },
        data: body,
      })
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json(
          { success: false, error: "Another participant in this cohort already uses that email." },
          { status: 409 }
        )
      }
      throw error
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "UPDATE",
      entity: "ImpactLabParticipant",
      entityId: params.id,
      changes: { fields: Object.keys(body) },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: updated })
  },
})

export const DELETE = createHandler<undefined, { id: string }>({
  resource: "impact-lab",
  action: "delete",
  handler: async ({ request, user, params }) => {
    const existing = await prisma.impactLabParticipant.findUnique({ where: { id: params.id } })
    if (!existing) {
      return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
    }

    await prisma.impactLabParticipant.delete({ where: { id: params.id } })

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "ImpactLabParticipant",
      entityId: params.id,
      changes: { fullName: existing.fullName, email: existing.email },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, message: "Participant deleted" })
  },
})
