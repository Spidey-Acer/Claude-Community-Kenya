import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit } from "@/lib/rate-limit"
import { createHandler } from "@/lib/api-handler"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { resolveAdminCohort } from "@/lib/impact-lab/event-store"
import {
  publishBodySchema,
  executePublish,
} from "@/lib/impact-lab/results/publish"

/**
 * GET — whether this cohort's final run has already been published, so the
 * admin panel can render the post-publish summary (and hide the button)
 * after a page reload rather than only right after the POST that did it.
 */
export async function GET(request: NextRequest) {
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, resultsPublishedAt: true },
  })

  if (!run?.resultsPublishedAt) {
    return NextResponse.json({
      success: true,
      data: { published: false, publishedAt: null, recipients: 0 },
    })
  }

  const recipients = await prisma.impactLabResultsEmail.count({
    where: { runId: run.id },
  })

  return NextResponse.json({
    success: true,
    data: {
      published: true,
      publishedAt: run.resultsPublishedAt.toISOString(),
      recipients,
    },
  })
}

export const POST = createHandler({
  resource: "impact-lab",
  action: "edit",
  handler: async ({ request, user }) => {
    const parsed = publishBodySchema.safeParse(
      await request.json().catch(() => null)
    )
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Pick the announced winners and confirm." },
        { status: 400 }
      )
    }
    const { dryRun } = parsed.data

    const rl = await rateLimit(request, {
      name: dryRun ? "impact-lab-publish-check" : "impact-lab-publish",
      maxRequests: dryRun ? 60 : 10,
      windowInSeconds: 300,
      identifier: () => `impact-lab-publish${dryRun ? "-check" : ""}:${user.id}`,
    })
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: "Too many attempts. Wait a moment and try again." },
        { status: 429, headers: rl.headers }
      )
    }

    if (!dryRun && parsed.data.confirm !== "PUBLISH") {
      return NextResponse.json(
        { success: false, error: "Type PUBLISH to confirm.", code: "CONFIRM_REQUIRED" },
        { status: 400 }
      )
    }

    const outcome = await executePublish(parsed.data)

    if (!outcome.ok) {
      return NextResponse.json(
        {
          success: false,
          error: outcome.error,
          ...(outcome.code ? { code: outcome.code } : {}),
          ...(outcome.readiness ? { readiness: outcome.readiness } : {}),
        },
        { status: outcome.status }
      )
    }

    if ("dryRun" in outcome) {
      return NextResponse.json({
        success: true,
        data: { dryRun: true, readiness: outcome.readiness },
      })
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "PUBLISH",
      entity: "ImpactLabMatchRun",
      entityId: "publish",
      changes: {
        announcedTeamIds: parsed.data.announcedTeamIds,
        announcedTrackWinnerIds: parsed.data.announcedTrackWinnerIds,
        announcementMode: parsed.data.announcementMode,
        confirmPodium: parsed.data.confirmPodium,
        recipients: outcome.recipients,
        allowUnscored: parsed.data.allowUnscored,
        unrankedTeams: outcome.unranked,
        confirmNoWinners: parsed.data.confirmNoWinners,
        acknowledgeUnderJudged: parsed.data.acknowledgeUnderJudged,
        acknowledgeTies: parsed.data.acknowledgeTies,
      },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({
      success: true,
      data: {
        publishedAt: outcome.publishedAt,
        recipients: outcome.recipients,
        unranked: outcome.unranked,
      },
    })
  },
})
