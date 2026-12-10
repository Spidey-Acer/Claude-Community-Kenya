import { NextRequest, NextResponse } from "next/server"
import { checkApiPermission } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { createHandler } from "@/lib/api-handler"
import { resolveAdminCohort } from "@/lib/impact-lab/event-store"
import { participantDraftSchema } from "@/lib/impact-lab/participant-schema"

export async function GET(request: NextRequest) {
  const check = await checkApiPermission("impact-lab", "view")
  if (!check.authorized) return check.response

  const { searchParams } = new URL(request.url)
  const cohort = await resolveAdminCohort(searchParams.get("cohort"))

  const participants = await prisma.impactLabParticipant.findMany({
    where: { cohort },
    orderBy: { createdAt: "asc" },
  })

  return NextResponse.json({ success: true, data: participants })
}

export const POST = createHandler({
  resource: "impact-lab",
  action: "create",
  schema: participantDraftSchema,
  handler: async ({ request, user, body }) => {
    const { searchParams } = new URL(request.url)
    const cohort = await resolveAdminCohort(searchParams.get("cohort"))

    let created
    try {
      created = await prisma.impactLabParticipant.create({
        data: { ...body, cohort },
      })
    } catch (error) {
      if ((error as { code?: string }).code === "P2002") {
        return NextResponse.json(
          { success: false, error: "A participant with this email already exists in this cohort." },
          { status: 409 }
        )
      }
      throw error
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "CREATE",
      entity: "ImpactLabParticipant",
      entityId: created.id,
      changes: { fullName: created.fullName, email: created.email, cohort },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({ success: true, data: created }, { status: 201 })
  },
})
