import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission } from "@/lib/rbac"
import { rateLimit } from "@/lib/rate-limit"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { safeCohort } from "@/lib/impact-lab/constants"
import { extractFrozenTeams } from "@/lib/impact-lab/member"
import {
  listTeamsForEmail,
  planTeamEmail,
  selectOneTeam,
  MAX_BODY_LENGTH,
  MAX_SUBJECT_LENGTH,
  type FrozenTeam,
} from "@/lib/impact-lab/team-email"
import { impactLabTeamMessageEmail, sendEmailBatchTracked } from "@/lib/email"

/**
 * Send one email to the members of exactly one Impact Lab team.
 *
 * Built after the results send reached 93 people and one team needed a
 * correction. The requirement that shapes everything here is that a bug must
 * not be able to mail the other 85: **the recipient set is derived from a
 * single `teamId` the admin explicitly picked, and from nothing else.** There
 * is no "all teams" path, no array of ids, no predicate over teams. The
 * decision itself lives in `@/lib/impact-lab/team-email`, which is pure and
 * asserted by `npm run verify:team-email` — this file only fetches, calls it,
 * logs, and dispatches.
 *
 * Deliberately not built on `results/notify/route.ts`. That route is a
 * resumable batch over `impact_lab_results_emails` rows; reusing or extending
 * it would mean the single-team path shared code with a path whose whole job
 * is reaching everyone.
 *
 * Read-only with respect to the run: nothing here writes to
 * `ImpactLabMatchRun`, the results snapshot, the judging tables, or the
 * results-email queue. It reads the run's frozen team JSON and the
 * participants table, and writes one audit-log row.
 *
 * Every failure answers 4xx with a JSON body, including unexpected ones —
 * Cloudflare replaces a 5xx with its own HTML error page, so a 500 would
 * reach the admin panel as unparseable HTML instead of a message.
 */

const bodySchema = z.object({
  cohort: z.string().max(60).optional(),
  teamId: z.string().min(1).max(128),
  subject: z.string().max(MAX_SUBJECT_LENGTH * 4),
  body: z.string().max(MAX_BODY_LENGTH * 4),
  confirmTeamName: z.string().max(300),
})

type RunTeams =
  | { ok: true; runId: string; teams: FrozenTeam[] }
  | { ok: false; status: 409; error: string }

/**
 * The latest final run for a cohort and the teams frozen into it.
 *
 * Used by both handlers, so the team an admin confirms in the GET is
 * necessarily the team the POST mails: `safeCohort` coerces bad input to the
 * default rather than refusing, so two handlers deriving the run differently
 * could disagree about which run they are looking at.
 *
 * Unlike the results sender this does not require the run to be published —
 * a correction email is exactly the kind of thing that may be needed before
 * or after publication, and gating on it would add a precondition this
 * feature does not need.
 */
async function loadFinalRunTeams(cohort: string): Promise<RunTeams> {
  const run = await prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true },
  })
  if (!run) return { ok: false, status: 409, error: "No final run for this cohort." }

  const teams = extractFrozenTeams(run.result)
  if (!teams) {
    return { ok: false, status: 409, error: "This run's team data is malformed." }
  }
  return { ok: true, runId: run.id, teams }
}

/** Project names by team id, for labelling the picker. */
async function projectNames(runId: string): Promise<Map<string, string>> {
  const submissions = await prisma.impactLabSubmission.findMany({
    where: { runId },
    select: { teamId: true, projectName: true },
  })
  return new Map(submissions.map((s) => [s.teamId, s.projectName]))
}

/**
 * GET — the picker, and the exact recipients of one chosen team.
 *
 * Without `teamId`: every team in the run as `{ teamId, teamName,
 * projectName, recipientCount }`. No email addresses — rendering a dropdown
 * is no reason to put 93 addresses on the wire.
 *
 * With `teamId`: that one team plus the precise list of people who would be
 * mailed, so the admin confirms against the real addresses rather than a
 * count. Refuses unless the id resolves to exactly one team.
 *
 * Gated at "edit", not "view", for the same reason `results/publish` gates
 * its GET that way: MODERATOR is the judge sign-in role and holds only "view"
 * on impact-lab, and the `teamId` form of this endpoint returns participants'
 * real email addresses.
 */
export async function GET(request: NextRequest) {
  try {
    const check = await checkApiPermission("impact-lab", "edit")
    if (!check.authorized) return check.response

    const cohort = safeCohort(request.nextUrl.searchParams.get("cohort"))
    const teamIdParam = request.nextUrl.searchParams.get("teamId")

    const run = await loadFinalRunTeams(cohort)
    if (!run.ok) {
      return NextResponse.json({ success: false, error: run.error }, { status: run.status })
    }

    const names = await projectNames(run.runId)

    // ── No team chosen yet: the picker's options.
    if (teamIdParam === null || teamIdParam.trim() === "") {
      const teams = listTeamsForEmail(run.teams).map((t) => ({
        ...t,
        projectName: names.get(t.teamId) ?? null,
      }))
      return NextResponse.json({ success: true, data: { cohort, teams } })
    }

    // ── One team chosen: resolve exactly who would be mailed.
    const selected = selectOneTeam(run.teams, teamIdParam)
    if (!selected.ok) {
      return NextResponse.json(
        { success: false, error: selected.error, code: selected.code },
        { status: selected.status }
      )
    }

    const participants = await prisma.impactLabParticipant.findMany({
      where: { cohort, id: { in: selected.team.memberIds } },
      select: { id: true, fullName: true, email: true },
    })

    // Same pure planner the POST uses, given a message that satisfies it, so
    // the recipient list previewed here is produced by the code that decides
    // the real send rather than a second implementation beside it.
    const plan = planTeamEmail({
      teams: run.teams,
      teamId: teamIdParam,
      confirmTeamName: selected.team.name,
      subject: "preview",
      body: "preview",
      participants,
    })
    if (!plan.ok) {
      return NextResponse.json(
        { success: false, error: plan.error, code: plan.code },
        { status: plan.status }
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        cohort,
        team: {
          teamId: plan.team.id,
          teamName: plan.team.name,
          projectName: names.get(plan.team.id) ?? null,
        },
        recipients: plan.recipients,
        recipientCount: plan.recipients.length,
        missingMemberIds: plan.missingMemberIds,
      },
    })
  } catch (error) {
    console.error("[TEAM-EMAIL] GET failed:", error)
    return NextResponse.json(
      { success: false, error: "Could not load teams. Try again.", code: "UNEXPECTED" },
      { status: 400 }
    )
  }
}

export async function POST(request: NextRequest) {
  // Guard order follows the existing admin routes (`results/publish`,
  // `results/notify`): CSRF, then auth, then rate limit, then validation.
  // The rate limiter is keyed to the caller's user id, so it cannot run
  // before auth has established who that is.
  try {
    const csrfError = withCsrfProtection(request)
    if (csrfError) return csrfError

    // "edit" — MODERATOR (the judge role) holds only "view" on impact-lab and
    // must not be able to send mail to participants at all.
    const check = await checkApiPermission("impact-lab", "edit")
    if (!check.authorized) return check.response

    // Tight on purpose. One correction to one team is a deliberate, rare act;
    // there is no legitimate flow that presses this repeatedly. Scoped to the
    // caller rather than the IP so a shared office network is not one bucket.
    const rl = await rateLimit(request, {
      maxRequests: 5,
      windowInSeconds: 600,
      identifier: () => `impact-lab-team-email:${check.user.id}`,
    })
    if (!rl.success) {
      return NextResponse.json(
        { success: false, error: "Too many sends. Wait a few minutes and try again." },
        { status: 429, headers: rl.headers }
      )
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Pick a team, write a subject and a message, and confirm the team name." },
        { status: 400 }
      )
    }

    const cohort = safeCohort(parsed.data.cohort)
    const run = await loadFinalRunTeams(cohort)
    if (!run.ok) {
      return NextResponse.json({ success: false, error: run.error }, { status: run.status })
    }

    // Resolved once here only to know which participant rows to fetch. The
    // authoritative decision — including this same single-team resolution —
    // is `planTeamEmail` below; this call cannot widen the recipient set,
    // because a wider fetch would still be narrowed by the plan's own walk of
    // one team's memberIds.
    const selected = selectOneTeam(run.teams, parsed.data.teamId)
    if (!selected.ok) {
      return NextResponse.json(
        { success: false, error: selected.error, code: selected.code },
        { status: selected.status }
      )
    }

    const participants = await prisma.impactLabParticipant.findMany({
      where: { cohort, id: { in: selected.team.memberIds } },
      select: { id: true, fullName: true, email: true },
    })

    // Single point of refusal: unknown/ambiguous team, wrong confirmation,
    // empty or oversized message, no recipients, more than the cap.
    const plan = planTeamEmail({
      teams: run.teams,
      teamId: parsed.data.teamId,
      confirmTeamName: parsed.data.confirmTeamName,
      subject: parsed.data.subject,
      body: parsed.data.body,
      participants,
    })
    if (!plan.ok) {
      return NextResponse.json(
        { success: false, error: plan.error, code: plan.code },
        { status: plan.status }
      )
    }

    // Logged before a single message is dispatched, so the record of who sent
    // what to whom exists even if Resend fails halfway through. `logAudit`
    // swallows its own errors, so this cannot itself break the send.
    await logAudit({
      userId: check.user.id,
      userName: check.user.name,
      userEmail: check.user.email,
      action: "CREATE",
      entity: "ImpactLabTeamEmail",
      entityId: plan.team.id,
      changes: {
        cohort,
        runId: run.runId,
        teamId: plan.team.id,
        teamName: plan.team.name,
        recipientCount: plan.recipients.length,
        subject: plan.subject,
        missingMemberIds: plan.missingMemberIds,
      },
      ...getRequestMetadata(request),
    })

    const sendResults = await sendEmailBatchTracked(
      plan.recipients.map((recipient) =>
        impactLabTeamMessageEmail({
          to: recipient.email,
          fullName: recipient.fullName,
          subject: plan.subject,
          body: plan.body,
        })
      )
    )

    // Per recipient, so a partial failure is visible rather than folded into
    // a total. Matched by index — `sendEmailBatchTracked` preserves input
    // order — with a defensive fallback if it ever returns short.
    const results = plan.recipients.map((recipient, i) => {
      const outcome = sendResults[i]
      return {
        participantId: recipient.participantId,
        fullName: recipient.fullName,
        email: recipient.email,
        ok: outcome?.ok ?? false,
        error: outcome?.ok ? null : (outcome?.error ?? "No send result returned."),
      }
    })
    const sent = results.filter((r) => r.ok).length

    return NextResponse.json({
      success: true,
      data: {
        teamId: plan.team.id,
        teamName: plan.team.name,
        subject: plan.subject,
        sent,
        failed: results.length - sent,
        missingMemberIds: plan.missingMemberIds,
        results,
      },
    })
  } catch (error) {
    // Includes the case `rateLimit` throws on: it raises rather than returns
    // when Redis is unreachable in production. A 4xx with JSON keeps the
    // reason visible in the admin panel; a 500 would arrive as Cloudflare's
    // own HTML page and read as "nothing happened".
    //
    // The wording does not promise nothing was sent, because a throw after
    // dispatch is possible — the audit log is the honest answer, and it is
    // written before any message goes out precisely so it can be.
    console.error("[TEAM-EMAIL] POST failed:", error)
    return NextResponse.json(
      {
        success: false,
        error:
          "Something went wrong handling this send. Check the audit log — an entry exists if the send was attempted — before trying again.",
        code: "UNEXPECTED",
      },
      { status: 400 }
    )
  }
}
