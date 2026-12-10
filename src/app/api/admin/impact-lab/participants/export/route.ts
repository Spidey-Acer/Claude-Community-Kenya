import { NextResponse } from "next/server"
import { createHandler } from "@/lib/api-handler"
import { prisma } from "@/lib/prisma"
import { resolveAdminCohort } from "@/lib/impact-lab/events/event-store"
import { toCsv } from "@/lib/impact-lab/exports/csv"

const HEADERS = [
  "fullName",
  "email",
  "phone",
  "institution",
  "experienceLevel",
  "primaryRole",
  "secondaryRoles",
  "technicalSkills",
  "interests",
  "availability",
  "preferredTeammates",
  // blockedTeammates is deliberately NOT exported — the schema contract says it
  // is never exposed in a CSV. One shared export file would reveal who blocked
  // whom. Organisers edit blocks in the admin UI, not via round-tripped CSV.
  "consentToMatch",
  "consentToShareContact",
]

/** Export all participants in a cohort as CSV. Multi-value fields joined with ";". */
export const GET = createHandler({
  resource: "impact-lab",
  action: "view",
  handler: async ({ request }) => {
    const { searchParams } = new URL(request.url)
  const cohort = await resolveAdminCohort(searchParams.get("cohort"))

  const participants = await prisma.impactLabParticipant.findMany({
    where: { cohort },
    orderBy: { fullName: "asc" },
  })

  const rows = participants.map((p) => [
    p.fullName,
    p.email,
    p.phone,
    p.institution,
    p.experienceLevel,
    p.primaryRole,
    p.secondaryRoles.join("; "),
    p.technicalSkills.join("; "),
    p.interests.join("; "),
    p.availability.join("; "),
    p.preferredTeammates.join("; "),
    p.consentToMatch,
    p.consentToShareContact,
  ])

  const csv = toCsv(HEADERS, rows)

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="impact-lab-participants-${cohort}.csv"`,
    },
  })
  },
})
