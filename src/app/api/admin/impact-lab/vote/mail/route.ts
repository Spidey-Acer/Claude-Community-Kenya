import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { getRequestMetadata, logAudit } from "@/lib/audit-log"
import { withCsrfProtection } from "@/lib/csrf"
import { sendEmailBatchTracked } from "@/lib/email"
import { extractVote, voteMailTargets, votePhase } from "@/lib/impact-lab/peer-vote"
import { readLockedRun, withRunLock, writeRunResult } from "@/lib/impact-lab/run-lock"
import { buildVoteEmail, voteMailVersions, voteRecipients } from "@/lib/impact-lab/vote-mail"
import { loadEntered, loadVoteContext } from "@/lib/impact-lab/vote-store"
import { rateLimit } from "@/lib/rate-limit"
import { checkApiPermission } from "@/lib/rbac"

/**
 * The vote's emails: a call to add to an entry while entries are open again, a
 * nudge about what is still missing from it,
 * each builder's own link once voting opens, and a reminder to those who have
 * not voted. Nothing is ever sent by itself; an organiser presses for each.
 *
 * GET shows the exact email without sending it. POST sends: a test to the
 * organiser pressing it, or the real one to the builders.
 */

export const maxDuration = 60

const kindSchema = z.enum(["finish", "nudge", "invite", "reminder"])
const bodySchema = z.object({
  kind: kindSchema,
  to: z.enum(["me", "builders"]),
  replyTo: z.string().max(254).transform((v) => v.trim()).pipe(z.email()),
})

/** One version of an email, and who gets that one. */
export interface VoteMailPreview {
  who: string
  subject: string
  html: string
}

function fail(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

async function ready(request: NextRequest) {
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response
  const context = await loadVoteContext(request.nextUrl.searchParams.get("cohort"))
  if (!context?.vote) return fail(409, "Set the times first. The email says when voting closes.")
  return { user: check.user, context: { ...context, vote: context.vote } }
}

export async function GET(request: NextRequest) {
  const loaded = await ready(request)
  if (loaded instanceof NextResponse) return loaded
  const kind = kindSchema.safeParse(request.nextUrl.searchParams.get("kind"))
  if (!kind.success) return fail(400, "Choose which email to see.")
  const data: VoteMailPreview[] = voteMailVersions(kind.data).map(({ who, state }) => {
    const { subject, html } = buildVoteEmail(loaded.context, kind.data, "builder@example.com", null, state)
    return { who, subject, html }
  })
  return NextResponse.json({ success: true, data })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const loaded = await ready(request)
  if (loaded instanceof NextResponse) return loaded
  const { user, context } = loaded
  const limit = await rateLimit(request, {
    name: "impact-lab-vote-mail",
    maxRequests: 20,
    windowInSeconds: 600,
    identifier: () => `impact-lab-vote-mail:${user.id}`,
  })
  if (!limit.success) return fail(429, "Too many sends in a row. Wait a few minutes.")
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return fail(400, "Enter the email address that replies should go to.")
  const { kind, to, replyTo } = body.data

  if (to === "me") {
    if (!user.email) return fail(400, "Your account has no email address.")
    const address = user.email
    const tests = voteMailVersions(kind).map(({ state }) => buildVoteEmail(context, kind, address, null, state, replyTo))
    const results = await sendEmailBatchTracked(tests)
    return results.every((result) => result.ok)
      ? NextResponse.json({ success: true, data: { sent: results.length, failed: 0 } })
      : fail(502, "The mail service refused that email. Try again in a moment.")
  }

  // A link that opens nothing, or a nudge towards a closed door, helps nobody.
  const phase = votePhase(context.vote, new Date())
  if (context.event.status === "DRAFT" || context.event.status === "ARCHIVED") {
    return fail(409, "Builders cannot open the page while this event is a draft or archived.")
  }
  if (phase === "closed") return fail(409, "Voting is closed.")
  const beforeVoting = kind === "finish" || kind === "nudge"
  const entriesOpen = context.event.status === "LIVE" && context.entriesCloseAt !== null && context.entriesCloseAt > new Date()
  if (beforeVoting && !entriesOpen) return fail(409, "Entries are closed, so nobody can add to one.")
  if (!beforeVoting && phase === "before") return fail(409, "Voting is not open yet.")

  // Marked as sent before sending, under the lock, so a second press while the
  // first is still going out finds nobody left to mail. Refused ones are
  // unmarked below. If the server dies in between, a builder can go without;
  // they can still ask the page for their link.
  const at = new Date()
  const entered = await loadEntered(context)
  // Each builder's own answer as it was when they were picked, so the version matches the reason.
  const answered = new Set<string>()
  const teamIds = await withRunLock(context.runId, async (tx) => {
    const fresh = await readLockedRun(tx, context.runId)
    const vote = extractVote(fresh?.result)
    if (!fresh || !vote) return []
    const targets = voteMailTargets(kind, vote, entered, at)
    if (targets.length === 0) return []
    for (const id of targets) if (vote.shared[id] !== undefined) answered.add(id)
    for (const id of targets) vote.mailed[id] = { ...vote.mailed[id], [kind]: at.toISOString() }
    await writeRunResult(tx, context.runId, { ...(fresh.result as object), vote })
    return targets
  })
  if (teamIds.length === 0) {
    return fail(409, kind === "reminder" || kind === "nudge" ? "Nobody is due this email right now." : "Everyone already has this email.")
  }

  const people = await voteRecipients(context, teamIds)
  // Where the event asks for no proof, a nudge must not say an entry is out for lack of it.
  const proofOptional = kind === "nudge" && !context.vote.needsProof
  const proven = new Set(entered.filter((entry) => entry.hasProof || proofOptional).map((entry) => entry.teamId))
  const results = await sendEmailBatchTracked(
    people.map(({ teamId, participantId, email }) =>
      buildVoteEmail(context, kind, email, participantId, { hasProof: proven.has(teamId), answered: answered.has(teamId) }, replyTo)
    )
  )
  const reached = new Set(people.filter((_, i) => results[i]?.ok).map((person) => person.teamId))
  const missed = teamIds.filter((id) => !reached.has(id))
  if (missed.length > 0) {
    await withRunLock(context.runId, async (tx) => {
      const fresh = await readLockedRun(tx, context.runId)
      const vote = extractVote(fresh?.result)
      if (!fresh || !vote) return
      for (const id of missed) delete vote.mailed[id]?.[kind]
      await writeRunResult(tx, context.runId, { ...(fresh.result as object), vote })
    })
  }

  const sent = results.filter((result) => result.ok).length
  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "CREATE",
    entity: "ImpactLabMatchRun",
    entityId: context.runId,
    changes: { voteMail: { kind, sent, failed: results.length - sent } },
    ...getRequestMetadata(request),
  })
  return NextResponse.json({ success: true, data: { sent, failed: results.length - sent } })
}
