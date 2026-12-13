import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { createHandler } from "@/lib/api-handler"
import { rateLimit, RateLimits, tooManyRequests } from "@/lib/rate-limit"
import { resolveAdminCohort } from "@/lib/impact-lab/events/event-store"
import { extractFrozenTeams } from "@/lib/impact-lab/teams/member"
import { serializeRubric, type ScoreSheet } from "@/lib/impact-lab/judging/judging"
import { resolveRubric } from "@/lib/impact-lab/judging/rubric-store"
import {
  generateDraft,
  submissionAsRecord,
} from "@/lib/impact-lab/judging/writeup-operations"

/**
 * Scoring a team from its written submission, for teams the panel did not see
 * demo. Claude drafts, a human decides. Nothing is written until an organiser
 * posts `action: "save"` with the numbers they accepted.
 */
export const maxDuration = 300

const bodySchema = z.object({
  teamId: z.string().min(1).max(64),
  action: z.enum(["draft", "save"]),
  scores: z.record(z.string().max(40), z.number()).optional(),
})

/** GET — submitted teams with no score of any kind yet. */
export const GET = createHandler({
  resource: "impact-lab",
  action: "edit",
  handler: async ({ request }) => {
  const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
  const rubric = serializeRubric(await resolveRubric(cohort))

  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true },
  })
  if (!run) {
    return NextResponse.json({ success: true, data: { teams: [], rubric } })
  }

  const teams = extractFrozenTeams(run.result) ?? []
  const teamIds = new Set(teams.map((t) => t.id))
  const nameById = new Map(teams.map((t) => [t.id, t.name]))

  const [submissions, scored] = await Promise.all([
    prisma.impactLabSubmission.findMany({
      where: { runId: run.id },
      select: {
        teamId: true,
        projectName: true,
        pitch: true,
        description: true,
        worksVsMocked: true,
        claudeUsage: true,
        track: true,
        problemTackled: true,
        repoUrl: true,
        demoUrl: true,
      },
    }),
    prisma.impactLabScore.findMany({
      where: { runId: run.id },
      select: { teamId: true },
      distinct: ["teamId"],
    }),
  ])

  const scoredTeamIds = new Set(scored.map((s) => s.teamId))

  const awaiting = submissions
    .filter((s) => teamIds.has(s.teamId) && !scoredTeamIds.has(s.teamId))
    .map((s) => ({
      teamId: s.teamId,
      teamName: nameById.get(s.teamId) ?? s.teamId,
      projectName: s.projectName,
      repoUrl: s.repoUrl,
      demoUrl: s.demoUrl,
      submission: submissionAsRecord(s),
    }))

  return NextResponse.json({ success: true, data: { teams: awaiting, rubric } })
  },
})

export const POST = createHandler({
  resource: "impact-lab",
  action: "edit",
  handler: async ({ request, user }) => {
    try {
      const parsed = bodySchema.safeParse(await request.json().catch(() => null))
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Pick a team and an action." },
          { status: 400 }
        )
      }

      const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
      const rubric = await resolveRubric(cohort)

      const run = await prisma.impactLabMatchRun.findFirst({
        where: { cohort, isFinal: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, result: true, judgingClosedAt: true },
      })
      if (!run) {
        return NextResponse.json(
          { success: false, error: "No final run to score against." },
          { status: 409 }
        )
      }

      if (run.judgingClosedAt) {
        return NextResponse.json(
          {
            success: false,
            error: "Judging is closed — results have been published.",
            code: "JUDGING_CLOSED",
          },
          { status: 409 }
        )
      }

      const teams = extractFrozenTeams(run.result) ?? []
      if (!teams.some((t) => t.id === parsed.data.teamId)) {
        return NextResponse.json(
          { success: false, error: "That team is not in the final run." },
          { status: 404 }
        )
      }

      const submission = await prisma.impactLabSubmission.findUnique({
        where: { runId_teamId: { runId: run.id, teamId: parsed.data.teamId } },
        select: {
          projectName: true,
          pitch: true,
          description: true,
          worksVsMocked: true,
          claudeUsage: true,
          track: true,
          problemTackled: true,
        },
      })
      if (!submission) {
        return NextResponse.json(
          {
            success: false,
            error: "This team has not submitted anything, so there is nothing to score.",
            code: "NO_SUBMISSION",
          },
          { status: 404 }
        )
      }

      if (parsed.data.action === "draft") {
        const rl = await rateLimit(request, RateLimits.FORM)
        if (!rl.success) return tooManyRequests(rl)

        const result = await generateDraft(rubric, submission)
        if (result) {
          return NextResponse.json({
            success: true,
            data: { scores: result.scores, reasoning: result.reasoning },
          })
        }

        return NextResponse.json(
          {
            success: false,
            error: "Could not draft scores for that team right now. Score it yourself — nothing is blocked.",
          },
          { status: 422 }
        )
      }

      // action === "save"
      const scoresInput = parsed.data.scores
      const scores: ScoreSheet = {}
      for (const criterion of rubric.criteria) {
        const value = scoresInput?.[criterion.key]
        if (
          typeof value !== "number" ||
          !Number.isInteger(value) ||
          value < criterion.min ||
          value > criterion.max
        ) {
          return NextResponse.json(
            {
              success: false,
              error: `${criterion.label} must be a whole number from ${criterion.min} to ${criterion.max} before saving.`,
            },
            { status: 400 }
          )
        }
        scores[criterion.key] = value
      }

      const judgeEmail = `organiser:${user.email}`

      await prisma.impactLabScore.upsert({
        where: {
          runId_teamId_judgeEmail: {
            runId: run.id,
            teamId: parsed.data.teamId,
            judgeEmail,
          },
        },
        create: {
          cohort,
          runId: run.id,
          teamId: parsed.data.teamId,
          judgeEmail,
          judgeName: "Organiser review",
          scores,
          writeupOnly: true,
        },
        update: {
          scores,
          judgeName: "Organiser review",
          writeupOnly: true,
        },
      })

      return NextResponse.json({ success: true, data: { saved: true } })
    } catch (error) {
      console.error("[judging/writeup] unhandled failure", error)
      return NextResponse.json(
        {
          success: false,
          error:
            error instanceof Error
              ? `Writeup scoring failed: ${error.message}`
              : "Writeup scoring failed for an unknown reason.",
        },
        { status: 500 }
      )
    }
  },
})
