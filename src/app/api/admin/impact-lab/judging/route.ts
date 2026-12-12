import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { createHandler } from "@/lib/api-handler"
import { getRequestMetadata, logAudit } from "@/lib/audit-log"
import {
  resolveJudge,
  buildJudgingView,
  judgingClosedMessage,
  recordJudgeScore,
} from "@/lib/impact-lab/judging/operations"

/**
 * Judging surface.
 *
 * Judges hold the MODERATOR role, whose `impact-lab` grant is `view` — they
 * read the field and record their own opinion, and must never be able to edit
 * runs, teams, or submissions. So the write here is gated on `view` plus
 * ownership of the scorecard: a judge can only ever write the row keyed to
 * their own signed-in email, enforced by the unique constraint rather than by
 * trusting a field from the client.
 */

export async function GET(request: NextRequest) {
  const judge = await resolveJudge()
  if (!judge.ok) return judge.response

  const data = await buildJudgingView(
    request.nextUrl.searchParams.get("cohort"),
    judge
  )
  return NextResponse.json({ success: true, data })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError

  const judge = await resolveJudge()
  if (!judge.ok) return judge.response

  const rawBody = await request.json().catch(() => null)
  const result = await recordJudgeScore(
    request.nextUrl.searchParams.get("cohort"),
    rawBody,
    judge
  )

  if (!result.ok) {
    return NextResponse.json(
      { success: false, error: result.error, ...(result.code ? { code: result.code } : {}) },
      { status: result.status }
    )
  }

  return NextResponse.json({ success: true, data: result.data })
}

/**
 * DELETE — remove every score one judge recorded for one run.
 *
 * Admin-gated on `delete`, which MODERATOR (the role judges hold) does not
 * have — so a code-gated judge cannot reach this, and `resolveJudge` is
 * deliberately NOT used here.
 */
export const DELETE = createHandler({
  resource: "impact-lab",
  action: "delete",
  handler: async ({ request, user }) => {
    const qp = z
      .object({
        runId: z.string().min(1).max(64),
        judgeId: z.string().min(1).max(320),
        teamId: z.string().min(1).max(64).optional(),
      })
      .safeParse({
        runId: request.nextUrl.searchParams.get("runId")?.trim() ?? "",
        judgeId: request.nextUrl.searchParams.get("judgeId")?.trim() ?? "",
        teamId: request.nextUrl.searchParams.get("teamId")?.trim() || undefined,
      })
    if (!qp.success) {
      return NextResponse.json(
        { success: false, error: "Both runId and judgeId are required." },
        { status: 400 }
      )
    }

    const run = await prisma.impactLabMatchRun.findUnique({
      where: { id: qp.data.runId },
      select: { id: true, cohort: true, judgingClosedAt: true, resultsPublishedAt: true },
    })
    if (!run) {
      return NextResponse.json(
        { success: false, error: "No such run." },
        { status: 404 }
      )
    }

    // Deleting scores after judging closed would change a result with
    // nothing on screen to say so.
    if (run.judgingClosedAt) {
      return NextResponse.json(
        {
          success: false,
          error: judgingClosedMessage(run.resultsPublishedAt),
          code: "JUDGING_CLOSED",
        },
        { status: 409 }
      )
    }

    const { count } = await prisma.impactLabScore.deleteMany({
      where: {
        runId: run.id,
        judgeEmail: qp.data.judgeId,
        ...(qp.data.teamId ? { teamId: qp.data.teamId } : {}),
      },
    })

    if (count === 0) {
      return NextResponse.json(
        {
          success: false,
          error: qp.data.teamId
            ? "That judge has no score for that team on this run."
            : "That judge has no scores on this run.",
        },
        { status: 404 }
      )
    }

    await logAudit({
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      action: "DELETE",
      entity: "ImpactLabScore",
      entityId: run.id,
      changes: {
        judgeId: qp.data.judgeId,
        ...(qp.data.teamId ? { teamId: qp.data.teamId } : {}),
        deleted: count,
        cohort: run.cohort,
      },
      ...getRequestMetadata(request),
    })

    return NextResponse.json({
      success: true,
      data: { deleted: count, judgeId: qp.data.judgeId },
    })
  },
})
