import { NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { createHandler } from "@/lib/api-handler"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { resolveAdminCohort } from "@/lib/impact-lab/events/event-store"
import { resolveRubric } from "@/lib/impact-lab/judging/rubric-store"
import {
  GENERATE_BATCH,
  generateReview,
  loadFinalRun,
  loadTeamContexts,
} from "@/lib/impact-lab/judging/review-operations"

/**
 * The Impact Lab review — one substantive written review per team, signed
 * "Claude Community Kenya".
 *
 * Reviews deliberately still work after judging closes and results publish:
 * they are commentary on the submission, not scores, so `judgingClosedAt`
 * does not block them the way it blocks the scoring routes.
 */

export const maxDuration = 300

const MODEL = "claude-sonnet-5"

const bodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("generate"),
    teamId: z.string().min(1).max(64).optional(),
    force: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("save"),
    teamId: z.string().min(1).max(64),
    text: z.string().min(1).max(8000),
  }),
  z.object({ action: z.literal("approve"), teamId: z.string().min(1).max(64) }),
  z.object({ action: z.literal("unapprove"), teamId: z.string().min(1).max(64) }),
])

/** GET — every submitted team with its judge notes and current review state. */
export const GET = createHandler({
  resource: "impact-lab",
  action: "edit",
  handler: async ({ request }) => {
  const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
  const run = await loadFinalRun(cohort)
  if (!run) {
    return NextResponse.json({ success: true, data: { teams: [] } })
  }

  const rubric = await resolveRubric(cohort)
  const { nameById, submissions, judgeNotesByTeam, trackFor } = await loadTeamContexts(
    run.id,
    run.result,
    run.settings,
    rubric
  )
  const reviews = await prisma.impactLabTeamReview.findMany({
    where: { runId: run.id },
    select: {
      teamId: true,
      text: true,
      generatedBy: true,
      editedAt: true,
      approvedAt: true,
      updatedAt: true,
    },
  })
  const reviewByTeam = new Map(reviews.map((r) => [r.teamId, r]))

  const teams = submissions
    .map((s) => {
      const review = reviewByTeam.get(s.teamId)
      const teamName = nameById.get(s.teamId) ?? s.teamId
      return {
        teamId: s.teamId,
        teamName,
        projectName: s.projectName,
        track: trackFor(s.teamId),
        judgeNotes: judgeNotesByTeam.get(s.teamId) ?? [],
        review: review
          ? {
              text: review.text,
              generatedBy: review.generatedBy,
              editedAt: review.editedAt?.toISOString() ?? null,
              approvedAt: review.approvedAt?.toISOString() ?? null,
              updatedAt: review.updatedAt.toISOString(),
            }
          : null,
      }
    })
    .sort((a, b) => a.teamName.localeCompare(b.teamName))

  return NextResponse.json({ success: true, data: { teams } })
  },
})

export const POST = createHandler({
  resource: "impact-lab",
  action: "edit",
  schema: bodySchema,
  rateLimit: { name: "impact-lab-reviews", maxRequests: 60, windowInSeconds: 300 },
  handler: async ({ request, user, body }) => {
    try {
      const cohort = await resolveAdminCohort(request.nextUrl.searchParams.get("cohort"))
      const run = await loadFinalRun(cohort)
      if (!run) {
        return NextResponse.json(
          { success: false, error: "No final run for this cohort." },
          { status: 409 }
        )
      }

      const audit = async (changes: Record<string, unknown>) =>
        logAudit({
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          action: "UPDATE",
          entity: "ImpactLabTeamReview",
          entityId: run.id,
          changes: { cohort, ...changes },
          ...getRequestMetadata(request),
        })

      // ── save / approve / unapprove ─────────────────────────────────
      if (body.action !== "generate") {
        const existing = await prisma.impactLabTeamReview.findUnique({
          where: { runId_teamId: { runId: run.id, teamId: body.teamId } },
          select: { id: true, text: true },
        })

        if (body.action === "save") {
          const submission = await prisma.impactLabSubmission.findUnique({
            where: { runId_teamId: { runId: run.id, teamId: body.teamId } },
            select: { teamId: true },
          })
          if (!submission) {
            return NextResponse.json(
              { success: false, error: "That team has no submission to review." },
              { status: 404 }
            )
          }
          await prisma.impactLabTeamReview.upsert({
            where: { runId_teamId: { runId: run.id, teamId: body.teamId } },
            create: {
              cohort,
              runId: run.id,
              teamId: body.teamId,
              text: body.text,
              generatedBy: user.email,
              editedAt: new Date(),
              editedBy: user.email,
            },
            update: {
              text: body.text,
              editedAt: new Date(),
              editedBy: user.email,
            },
          })
          await audit({ action: "save", teamId: body.teamId })
          return NextResponse.json({ success: true, data: { saved: true } })
        }

        if (!existing) {
          return NextResponse.json(
            { success: false, error: "No review exists for that team yet." },
            { status: 404 }
          )
        }

        if (body.action === "approve" && existing.text.trim() === "") {
          return NextResponse.json(
            { success: false, error: "Cannot approve an empty review." },
            { status: 400 }
          )
        }

        await prisma.impactLabTeamReview.update({
          where: { id: existing.id },
          data:
            body.action === "approve"
              ? { approvedAt: new Date(), approvedBy: user.email }
              : { approvedAt: null, approvedBy: null },
        })
        await audit({ action: body.action, teamId: body.teamId })
        return NextResponse.json({ success: true, data: { saved: true } })
      }

      // ── generate ───────────────────────────────────────────────────
      const rubric = await resolveRubric(cohort)
      const { submissions, contextFor } = await loadTeamContexts(
        run.id,
        run.result,
        run.settings,
        rubric
      )
      const existingReviews = await prisma.impactLabTeamReview.findMany({
        where: { runId: run.id },
        select: { teamId: true, editedAt: true, approvedAt: true },
      })
      const existingByTeam = new Map(existingReviews.map((r) => [r.teamId, r]))

      if (body.teamId) {
        const submission = submissions.find((s) => s.teamId === body.teamId)
        if (!submission) {
          return NextResponse.json(
            { success: false, error: "That team has no submission to review." },
            { status: 404 }
          )
        }
        const existing = existingByTeam.get(body.teamId)
        if (existing && (existing.editedAt || existing.approvedAt) && !body.force) {
          return NextResponse.json(
            {
              success: false,
              error:
                "This review has been edited or approved. Regenerating will replace that text with a fresh draft — confirm to proceed.",
              code: "REVIEW_PROTECTED",
            },
            { status: 409 }
          )
        }

        const text = await generateReview(contextFor(submission), rubric)
        if (text === null) {
          return NextResponse.json(
            {
              success: false,
              error:
                "Could not draft a review for that team right now. You can write it by hand — nothing is blocked.",
            },
            { status: 422 }
          )
        }

        await prisma.impactLabTeamReview.upsert({
          where: { runId_teamId: { runId: run.id, teamId: body.teamId } },
          create: { cohort, runId: run.id, teamId: body.teamId, text, generatedBy: MODEL },
          update: {
            text,
            generatedBy: MODEL,
            editedAt: null,
            editedBy: null,
            approvedAt: null,
            approvedBy: null,
          },
        })
        await audit({ action: "generate", teamId: body.teamId, forced: body.force === true })
        return NextResponse.json({ success: true, data: { generated: 1, remaining: 0 } })
      }

      const missing = submissions.filter((s) => !existingByTeam.has(s.teamId))
      const batch = missing.slice(0, GENERATE_BATCH)

      let generated = 0
      const failedProjects: string[] = []
      for (const submission of batch) {
        const text = await generateReview(contextFor(submission), rubric)
        if (text === null) {
          failedProjects.push(submission.projectName)
          continue
        }
        try {
          await prisma.impactLabTeamReview.create({
            data: { cohort, runId: run.id, teamId: submission.teamId, text, generatedBy: MODEL },
          })
          generated += 1
        } catch {
          // Unique violation — a concurrent call already drafted this team.
        }
      }

      const remaining = missing.length - batch.length + failedProjects.length
      await audit({ action: "generate-batch", generated, remaining, failed: failedProjects })

      return NextResponse.json({
        success: true,
        data: { generated, remaining, failed: failedProjects },
      })
    } catch (error) {
      console.error("[impact-lab/reviews] unhandled failure", error)
      return NextResponse.json(
        {
          success: false,
          error:
            error instanceof Error
              ? `Reviews failed: ${error.message}`
              : "Reviews failed for an unknown reason.",
        },
        { status: 500 }
      )
    }
  },
})
