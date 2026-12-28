import { NextRequest, NextResponse } from "next/server"
import { randomInt } from "node:crypto"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission } from "@/lib/rbac"
import { getRequestMetadata, logAudit } from "@/lib/audit-log"
import { validCohort } from "@/lib/impact-lab/event-lifecycle"
import { editCode, eventCode, spacedCode } from "@/lib/impact-lab/entry-access"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { getEventByCohort } from "@/lib/impact-lab/event-store"
import { computeShortlist, extractFinals, pitchOrder, topTie } from "@/lib/impact-lab/finals"
import { standings, type ScoreSheet } from "@/lib/impact-lab/judging"
import { extractFrozenTeams } from "@/lib/impact-lab/member"
import { extractOnStage } from "@/lib/impact-lab/roster"
import { resolveRubric } from "@/lib/impact-lab/rubric-store"
import { readLockedRun, withRunLock, writeRunResult } from "@/lib/impact-lab/run-lock"
import { openSoloRun } from "@/lib/impact-lab/solo-team"

/**
 * The shortlist desk: who the typed entries put through, the pitch order, and
 * where the finalists stand after pitching.
 *
 * A route of its own rather than more branches on `runs/[id]`, because it
 * also has to answer before any run exists. Gated on `edit`, not `view`: it
 * returns live standings and builders' edit codes, and judges sign in with a
 * role that holds `view`.
 */

/** One entry as the desk lists it. */
export interface FinalsRow {
  teamId: string
  name: string
  projectName: string | null
  average: number | null
  judgeCount: number
  /** Judges who saved this scorecard after the list was locked, so after the pitch. */
  judgesSinceLock: number
  /** For an organiser helping a builder who lost theirs. Null without an email. */
  editCode: string | null
}

export interface FinalsData {
  eventStatus: string
  eventCode: string
  runId: string | null
  /** Judges who have scored anything. An entry with fewer was not read by everyone. */
  judgeCount: number
  finalistCount: number
  pitchSeconds: number
  /** Best first; entries nobody has scored last. */
  rows: FinalsRow[]
  /** The cut as the scores stand now. */
  suggested: string[]
  order: string[]
  lockedAt: string | null
  /** Finalists level at the top: what the room votes on. */
  tied: string[]
  onStageTeamId: string | null
}

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open") }),
  z.object({ action: z.literal("lock"), teamIds: z.array(z.string().min(1).max(64)).min(1).max(80) }),
  z.object({ action: z.literal("clear") }),
])

function fail(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

function findFinalRun(cohort: string) {
  return prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true, resultsPublishedAt: true },
  })
}

/** The event behind `?cohort=`, when it has a shortlist at all. */
async function resolveEvent(request: NextRequest) {
  const cohort = validCohort(request.nextUrl.searchParams.get("cohort"))
  const finalistCount = cohort ? formatForCohort(cohort).finalistCount : null
  const event = cohort && finalistCount ? await getEventByCohort(cohort) : null
  return event && finalistCount ? { event, finalistCount } : null
}

async function loadFinals(
  cohort: string,
  eventStatus: string,
  finalistCount: number
): Promise<FinalsData> {
  const run = await findFinalRun(cohort)
  const teams = extractFrozenTeams(run?.result) ?? []
  const memberIds = teams.flatMap((team) => team.memberIds)
  const [rubric, submissions, scores, builders] = await Promise.all([
    resolveRubric(cohort),
    prisma.impactLabSubmission.findMany({
      where: { runId: run?.id ?? "" },
      select: { teamId: true, projectName: true },
    }),
    prisma.impactLabScore.findMany({
      where: { runId: run?.id ?? "" },
      select: { teamId: true, judgeEmail: true, scores: true, updatedAt: true },
    }),
    prisma.impactLabParticipant.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, email: true, entryKey: true },
    }),
  ])

  const projectByTeam = new Map(submissions.map((s) => [s.teamId, s.projectName]))
  const builderById = new Map(builders.map((b) => [b.id, b]))
  const table = standings(
    scores.map((s) => ({
      judgeEmail: s.judgeEmail,
      teamId: s.teamId,
      sheet: (s.scores ?? {}) as ScoreSheet,
    })),
    rubric
  )
  const standingByTeam = new Map(table.map((row) => [row.teamId, row]))
  const finals = extractFinals(run?.result)
  const lockedAt = finals ? new Date(finals.lockedAt).getTime() : null

  const rows = teams
    .map((team): FinalsRow => {
      const standing = standingByTeam.get(team.id)
      const builder = builderById.get(team.memberIds[0] ?? "")
      return {
        teamId: team.id,
        name: team.name,
        projectName: projectByTeam.get(team.id) ?? null,
        average: standing?.average ?? null,
        judgeCount: standing?.judgeCount ?? 0,
        judgesSinceLock:
          lockedAt === null
            ? 0
            : scores.filter((s) => s.teamId === team.id && s.updatedAt.getTime() > lockedAt).length,
        editCode: builder ? editCode(cohort, builder.id, builder.entryKey) : null,
      }
    })
    // Stable for equal scores: the order people entered in.
    .sort((a, b) => (b.average ?? -1) - (a.average ?? -1))

  return {
    eventStatus,
    eventCode: spacedCode(eventCode(cohort)),
    runId: run?.id ?? null,
    judgeCount: new Set(scores.map((s) => s.judgeEmail)).size,
    finalistCount,
    pitchSeconds: formatForCohort(cohort).pitchSeconds,
    rows,
    suggested: computeShortlist(table, new Set(projectByTeam.keys()), finalistCount),
    order: finals?.order ?? [],
    lockedAt: finals?.lockedAt ?? null,
    tied: finals ? topTie(table, finals.order) : [],
    onStageTeamId: extractOnStage(run?.result)?.teamId ?? null,
  }
}

export async function GET(request: NextRequest) {
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  const resolved = await resolveEvent(request)
  // Not an error: most events have no shortlist, and the tab says so.
  if (!resolved) return NextResponse.json({ success: true, data: null })
  const { event, finalistCount } = resolved
  return NextResponse.json({
    success: true,
    data: await loadFinals(event.cohort, event.status, finalistCount),
  })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  const resolved = await resolveEvent(request)
  if (!resolved) return fail(404, "This event has no shortlist.")
  const { event, finalistCount } = resolved
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail(400, "Pick at least one person for the shortlist.")
  const body = parsed.data

  if (body.action === "open") {
    await openSoloRun(event.cohort, event.tracks)
  } else {
    const run = await findFinalRun(event.cohort)
    if (!run) return fail(409, "Nobody has entered yet.")
    if (run.resultsPublishedAt) return fail(409, "Results are published, so the shortlist can no longer change.")

    const outcome = await withRunLock(run.id, async (tx) => {
      const fresh = await readLockedRun(tx, run.id)
      const result = (fresh?.result ?? {}) as Record<string, unknown>
      if (body.action === "clear") {
        await writeRunResult(tx, run.id, { ...result, finals: null, onStage: null })
        return "ok" as const
      }
      const entered = new Set(
        (
          await tx.impactLabSubmission.findMany({ where: { runId: run.id }, select: { teamId: true } })
        ).map((s) => s.teamId)
      )
      if (body.teamIds.some((id) => !entered.has(id))) return "unknown" as const
      const order = pitchOrder(extractFinals(result)?.order ?? [], body.teamIds, (max) => randomInt(max))
      // Re-locking keeps the first time: it marks when pitches could begin,
      // and moving it would forget which scorecards were updated since.
      const lockedAt = extractFinals(result)?.lockedAt ?? new Date().toISOString()
      await writeRunResult(tx, run.id, { ...result, finals: { order, lockedAt } })
      return "ok" as const
    })
    if (outcome === "unknown") return fail(400, "Someone on that list has no saved entry. Reload and try again.")
  }

  await logAudit({
    userId: check.user.id,
    userName: check.user.name,
    userEmail: check.user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: event.cohort,
    changes: {
      finals: body.action,
      ...(body.action === "lock" ? { teamIds: body.teamIds } : {}),
    },
    ...getRequestMetadata(request),
  })

  return NextResponse.json({
    success: true,
    data: await loadFinals(event.cohort, event.status, finalistCount),
  })
}
