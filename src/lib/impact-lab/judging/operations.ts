import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { checkApiPermission } from "@/lib/rbac"
import { readJudgeSession } from "@/lib/impact-lab/judging/judge-access"
import { getEventByCohort, resolveAdminCohort } from "@/lib/impact-lab/events/event-store"
import { extractFrozenTeams } from "@/lib/impact-lab/teams/member"
import type {
  JudgeSubmissionView,
  JudgeTeamMember,
  JudgeTeamRow,
} from "@/lib/impact-lab/judging/judge-team"
import type { TeamWithLeader } from "@/lib/impact-lab/teams/roster"
import {
  resolveTeamTrack,
  scoreTotal,
  standings,
  totalOutOf,
  trackLabelIndex,
  type JudgingRubric,
  type ScoreSheet,
} from "@/lib/impact-lab/judging/judging"
import { resolveRubric } from "@/lib/impact-lab/judging/rubric-store"

/**
 * Who is scoring: a signed-in staff member, or a code-gated judge.
 *
 * Staff keep their existing RBAC guard untouched. The code-gated branch is
 * ADDITIONAL and strictly narrower — it reaches only the judging route, which
 * reads the judging payload and writes score rows, and nothing else in the admin
 * surface. A code-gated identity is always prefixed `name:`, so it can never
 * collide with a real account's email in the unique constraint.
 *
 * `isStaff` is decided by the RBAC check ALONE, never by which branch matched.
 * An organiser who signed into the judge screen to test it is carrying both a
 * judge cookie and a staff session, and treating them as a bare judge would
 * strip the standings out of the response the admin leaderboard reads.
 */
export async function resolveJudge(): Promise<
  | { ok: true; identity: string; displayName: string; isStaff: boolean }
  | { ok: false; response: Response }
> {
  const check = await checkApiPermission("impact-lab", "view")

  const judge = await readJudgeSession()
  if (judge) {
    return {
      ok: true,
      // The cookie wins on identity: scores written from the judge screen
      // belong to the name typed there, not to the account behind it.
      identity: judge.identity,
      displayName: judge.displayName,
      isStaff: check.authorized,
    }
  }

  if (!check.authorized) return { ok: false, response: check.response }
  return {
    ok: true,
    identity: check.user.email,
    displayName: check.user.name,
    isStaff: true,
  }
}

/**
 * The score schema for one cohort's rubric, built per request.
 *
 * The scale is a property of the rubric, not of the system: Afretec's "Problem
 * Definition" runs to 10 while every Impact Lab criterion stops at 5. A
 * module-scope `min(1).max(5)` over a fixed key list therefore rejected every
 * legitimate high score on the Afretec sheet AND validated none of its keys.
 *
 * Each criterion is optional, because judges save half-filled sheets as they
 * watch — but the object is strict, so a key from a DIFFERENT rubric is
 * rejected rather than silently dropped. A stale tab posting the previous
 * event's criteria would otherwise store an empty sheet and report success.
 */
export function buildScoreSchema(rubric: JudgingRubric) {
  const shape: Record<string, z.ZodOptional<z.ZodNumber>> = {}
  for (const criterion of rubric.criteria) {
    shape[criterion.key] = z
      .number()
      .int()
      .min(criterion.min)
      .max(criterion.max)
      .optional()
  }
  return z.object({
    teamId: z.string().min(1).max(64),
    scores: z.strictObject(shape),
    feedback: z.string().max(4000).optional(),
  })
}

/**
 * A 400 a judge can act on.
 *
 * Two failures look identical under a generic message and need opposite
 * responses: a score outside a criterion's range (fix the number) and a key the
 * rubric does not have (the tab is stale — reload). At a live event the wrong
 * message costs a judge minutes, so name which one happened.
 */
export function scoreValidationError(error: z.ZodError, rubric: JudgingRubric): string {
  for (const issue of error.issues) {
    if (issue.path[0] !== "scores") continue
    if (issue.code === "unrecognized_keys") {
      return `This page is scoring criteria that are not on the ${rubric.label} rubric. Reload the page and score again.`
    }
    const criterion = rubric.criteria.find((c) => c.key === issue.path[1])
    if (criterion) {
      return `${criterion.label} must be a whole number from ${criterion.min} to ${criterion.max}.`
    }
  }
  return `Check the scores — on the ${rubric.label} rubric each criterion takes a whole number within its own range.`
}

/**
 * The rubric as the judging screen needs it: the criteria to render, the scale
 * for each one, and the denominator to quote totals against.
 *
 * Projected field by field rather than spread, so adding an internal field to
 * `JudgingRubric` cannot silently widen this wire contract. `totalOutOf` is the
 * derived value rather than the declared one — derived cannot drift from the
 * criteria the judge is actually filling in.
 */
export function serializeRubric(rubric: JudgingRubric) {
  return {
    id: rubric.id,
    label: rubric.label,
    scoring: rubric.scoring,
    totalOutOf: totalOutOf(rubric),
    scoreLabels: rubric.scoreLabels,
    criteria: rubric.criteria.map((c) => ({
      key: c.key,
      label: c.label,
      guidance: c.guidance,
      min: c.min,
      max: c.max,
      weight: c.weight,
    })),
  }
}

/**
 * Build the full judging view payload for a GET request.
 *
 * Returns the shaped data object; the route wraps it in NextResponse.
 */
export async function buildJudgingView(
  cohortParam: string | null,
  judge: { identity: string; isStaff: boolean }
) {
  const cohort = await resolveAdminCohort(cohortParam)
  const rubric = await resolveRubric(cohort)
  const event = await getEventByCohort(cohort)

  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true },
  })

  if (!run) {
    return {
      teams: [],
      mine: {},
      ...(judge.isStaff ? { standings: [] } : {}),
      finalRunId: null,
      rubric: serializeRubric(rubric),
    }
  }

  // Cast: `leaderId` is written onto the frozen team by the roster routes and
  // is not part of the matcher's own `Team`. See roster.ts for why it lives
  // there rather than in the matching types.
  const teams = (extractFrozenTeams(run.result) ?? []) as TeamWithLeader[]

  // A judge sees only their own sheets. Another judge's numbers would anchor
  // them, so those rows are never fetched on the judge branch at all — the
  // aggregate is a staff surface and is read only when staff asked for it.
  const scoreWhere = judge.isStaff
    ? { runId: run.id }
    : { runId: run.id, judgeEmail: judge.identity }

  const memberIds = [...new Set(teams.flatMap((t) => t.memberIds))]

  const [submissions, scoreRows, participants] = await Promise.all([
    prisma.impactLabSubmission.findMany({
      where: { runId: run.id },
      select: {
        teamId: true,
        projectName: true,
        pitch: true,
        problemTackled: true,
        worksVsMocked: true,
        claudeUsage: true,
        repoUrl: true,
        demoUrl: true,
        videoUrl: true,
        screenshotUrl: true,
        slidesUrl: true,
        createdAt: true,
      },
    }),
    prisma.impactLabScore.findMany({
      where: scoreWhere,
      select: {
        teamId: true,
        judgeEmail: true,
        judgeName: true,
        scores: true,
        feedback: true,
        updatedAt: true,
      },
    }),
    memberIds.length === 0
      ? Promise.resolve([])
      : prisma.impactLabParticipant.findMany({
          where: { id: { in: memberIds } },
          select: { id: true, fullName: true, primaryRole: true },
        }),
  ])

  const submissionByTeam = new Map(submissions.map((s) => [s.teamId, s]))
  const participantById = new Map(participants.map((p) => [p.id, p]))

  const mine: Record<
    string,
    { scores: ScoreSheet; feedback: string | null; savedAt: string }
  > = {}
  for (const row of scoreRows) {
    if (row.judgeEmail !== judge.identity) continue
    mine[row.teamId] = {
      scores: (row.scores ?? {}) as ScoreSheet,
      feedback: row.feedback,
      savedAt: row.updatedAt.toISOString(),
    }
  }

  // Track labels come from the event, keyed off how the matcher actually
  // partitioned each team — see `resolveTeamTrack`. Parsing the team name
  // instead puts every matcher-built team in "Unassigned".
  const labelByKey = trackLabelIndex(event?.tracks ?? [])

  const rows: JudgeTeamRow[] = teams.map((team) => {
    const trackLabel = resolveTeamTrack(team, labelByKey)
    const members: JudgeTeamMember[] = team.memberIds
      .map((id) => participantById.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({
        id: p.id,
        fullName: p.fullName,
        primaryRole: p.primaryRole,
        isLeader: p.id === team.leaderId,
      }))
    const submission = submissionByTeam.get(team.id)

    return {
      teamId: team.id,
      teamName: team.name,
      table: team.table ?? null,
      track: trackLabel,
      trackKey: team.trackKey ?? null,
      trackLabel,
      memberCount: team.memberIds.length,
      members,
      leaderName: members.find((m) => m.isLeader)?.fullName ?? null,
      submission: submission
        ? ({
            projectName: submission.projectName,
            pitch: submission.pitch,
            problemTackled: submission.problemTackled,
            worksVsMocked: submission.worksVsMocked,
            claudeUsage: submission.claudeUsage,
            repoUrl: submission.repoUrl,
            demoUrl: submission.demoUrl,
            videoUrl: submission.videoUrl,
            screenshotUrl: submission.screenshotUrl,
            slidesUrl: submission.slidesUrl,
            submittedAt: submission.createdAt.toISOString(),
          } satisfies JudgeSubmissionView)
        : null,
    }
  })

  return {
    finalRunId: run.id,
    teams: rows,
    mine,
    ...(judge.isStaff
      ? {
          standings: standings(
            scoreRows.map((s) => ({
              judgeEmail: s.judgeEmail,
              teamId: s.teamId,
              sheet: (s.scores ?? {}) as ScoreSheet,
            })),
            rubric
          ),
        }
      : {}),
    rubric: serializeRubric(rubric),
  }
}

/**
 * Validate and record a judge's scorecard for one team.
 *
 * Returns `{ ok: true, data }` on success or `{ ok: false, error, status }` on
 * validation/domain failure, so the route can wrap the result in NextResponse.
 */
/**
 * Judging closes before results go out — and can be closed with nothing
 * published yet. Saying "results have been published" in that gap sent judges
 * looking for results that did not exist (alpha scenario C, 2026-12-12).
 */
export function judgingClosedMessage(resultsPublishedAt: Date | null): string {
  return resultsPublishedAt
    ? "Judging is closed and the results have been published."
    : "Judging is closed. An organiser can reopen it from the admin desk if a score still needs to land."
}

export async function recordJudgeScore(
  cohortParam: string | null,
  rawBody: unknown,
  judge: { identity: string; displayName: string }
): Promise<
  | { ok: true; data: { teamId: string; total: number; totalOutOf: number } }
  | { ok: false; error: string; status: number; code?: string }
> {
  const cohort = await resolveAdminCohort(cohortParam)
  const rubric = await resolveRubric(cohort)

  const parsed = buildScoreSchema(rubric).safeParse(rawBody)
  if (!parsed.success) {
    return { ok: false, error: scoreValidationError(parsed.error, rubric), status: 400 }
  }

  // Copy only this rubric's keys. The schema already rejects anything else, so
  // this is belt-and-braces — but it also drops the `undefined` slots an
  // unfilled criterion leaves behind, which must not be stored as JSON nulls.
  const scores: ScoreSheet = {}
  for (const criterion of rubric.criteria) {
    const value = parsed.data.scores[criterion.key]
    if (typeof value === "number") scores[criterion.key] = value
  }
  if (Object.keys(scores).length === 0) {
    return { ok: false, error: "Score at least one criterion.", status: 400 }
  }

  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true, judgingClosedAt: true, resultsPublishedAt: true },
  })
  if (!run) {
    return { ok: false, error: "No final run to judge against.", status: 409 }
  }

  if (run.judgingClosedAt) {
    return {
      ok: false,
      error: judgingClosedMessage(run.resultsPublishedAt),
      status: 409,
      code: "JUDGING_CLOSED",
    }
  }

  const teams = extractFrozenTeams(run.result) ?? []
  if (!teams.some((t) => t.id === parsed.data.teamId)) {
    return { ok: false, error: "That team is not in the final run.", status: 404 }
  }

  await prisma.impactLabScore.upsert({
    where: {
      runId_teamId_judgeEmail: {
        runId: run.id,
        teamId: parsed.data.teamId,
        judgeEmail: judge.identity,
      },
    },
    create: {
      cohort,
      runId: run.id,
      teamId: parsed.data.teamId,
      judgeEmail: judge.identity,
      judgeName: judge.displayName,
      scores,
      feedback: parsed.data.feedback?.trim() || null,
    },
    update: {
      scores,
      feedback: parsed.data.feedback?.trim() || null,
      judgeName: judge.displayName,
    },
  })

  return {
    ok: true,
    data: {
      teamId: parsed.data.teamId,
      total: scoreTotal(scores, rubric),
      totalOutOf: totalOutOf(rubric),
    },
  }
}
