import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { EMAIL_TO_ADMIN } from "@/lib/email"
import { checkApiPermission } from "@/lib/rbac"
import { getRequestMetadata, logAudit } from "@/lib/audit-log"
import { emptyVote, extractVote, onBallot, picksNeeded, sameNameGroups, tally, votePhase, voteMailTargets, voteTie, type PeerVote, type VotePhase } from "@/lib/impact-lab/peer-vote"
import { linkWarning } from "@/lib/impact-lab/link-warning"
import { readLockedRun, withRunLock, writeRunResult } from "@/lib/impact-lab/run-lock"
import { hasProof, loadEntered, loadVoteContext, type VoteContext } from "@/lib/impact-lab/vote-store"

/**
 * The organisers' side of the builders' vote: its times, who has voted, and
 * the totals the final call is made from. It names no winner.
 *
 * Gated on `edit`, not `view`, because it returns live totals. It never
 * returns who voted for whom: voters are told organisers see who has voted.
 */

export interface VoteAdminRow {
  teamId: string
  name: string
  projectName: string
  points: number
  /** How many picked it first, second, third. */
  places: number[]
  voted: boolean
  /** Whether the other builders may read its answers. Null when its builder has not said. */
  shared: boolean | null
  excluded: boolean
  hasProof: boolean
  /** Taking part: not left off, and with proof where the event asks for it. */
  onBallot: boolean
  /** When it was first sent. Entries reopened after the night, so late ones are worth a look. */
  firstSentAt: string
  /** Links that are often private or dead for everyone but their maker, and why. */
  linksToCheck: { label: string; url: string; why: string }[]
  /** Other entries under what may be the same person's name. */
  sameNameAs: string[]
}

export interface VoteAdminData {
  eventStatus: string
  phase: VotePhase | null
  openAt: string | null
  closeAt: string | null
  entriesCloseAt: string | null
  needsProof: boolean
  points: readonly number[]
  picksNeeded: number
  ballotSize: number
  ballotsIn: number
  /** Best first; entries taken off the ballot last. */
  rows: VoteAdminRow[]
  /** Level on the most points. */
  tied: string[]
  /** How many builders each email would go to if sent now. */
  toFinish: number
  toNudge: number
  toInvite: number
  toRemind: number
  /** Where replies go unless the organiser types another address. */
  replyTo: string
}

const time = z.iso.datetime({ offset: true })
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("times"), closeAt: time, needsProof: z.boolean() }),
  z.object({ action: z.literal("close") }),
  z.object({ action: z.literal("exclude"), teamId: z.string().min(1).max(64), excluded: z.boolean() }),
])

function fail(status: number, error: string): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

async function load({ event, format, runId, teams, vote, entriesCloseAt }: VoteContext): Promise<VoteAdminData> {
  const submissions = await prisma.impactLabSubmission.findMany({
    where: { runId },
    select: { teamId: true, projectName: true, videoUrl: true, demoUrl: true, repoUrl: true, slidesUrl: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  })
  const nameById = new Map(teams.map((team) => [team.id, team.name]))
  const entries = submissions.map((s) => ({
    teamId: s.teamId,
    projectName: s.projectName,
    hasProof: hasProof(s, format.shortEntry),
    firstSentAt: s.createdAt.toISOString(),
    linksToCheck: format.shortEntry.proofs.flatMap(({ field, open }) => {
      const why = linkWarning(s[field])
      return why ? [{ label: open, url: s[field]!, why }] : []
    }),
    name: nameById.get(s.teamId) ?? "No longer in this event",
  }))
  const { points } = format.peerVote
  const now = new Date()
  const current: PeerVote = vote ?? emptyVote()
  const ballot = onBallot(entries, current)
  const table = tally(current, ballot, points)
  const standing = new Map(table.map((row) => [row.teamId, row]))
  const twins = sameNameGroups(entries)
  const place = new Map(table.map((row, i) => [row.teamId, i]))

  return {
    eventStatus: event.status,
    phase: vote ? votePhase(vote, now) : null,
    openAt: vote?.openAt ?? null,
    closeAt: vote?.closeAt ?? null,
    entriesCloseAt: entriesCloseAt?.toISOString() ?? null,
    needsProof: current.needsProof,
    points,
    picksNeeded: picksNeeded(points.length, ballot.length),
    ballotSize: ballot.length,
    ballotsIn: ballot.filter((id) => current.ballots[id]).length,
    rows: entries
      .map((entry): VoteAdminRow => ({
        teamId: entry.teamId,
        name: entry.name,
        projectName: entry.projectName,
        points: standing.get(entry.teamId)?.points ?? 0,
        places: standing.get(entry.teamId)?.places ?? points.map(() => 0),
        voted: Boolean(current.ballots[entry.teamId]),
        shared: current.shared[entry.teamId] ?? null,
        excluded: current.excluded.includes(entry.teamId),
        hasProof: entry.hasProof,
        onBallot: standing.has(entry.teamId),
        firstSentAt: entry.firstSentAt,
        linksToCheck: entry.linksToCheck,
        sameNameAs: (twins.find((ids) => ids.includes(entry.teamId)) ?? [])
          .filter((id) => id !== entry.teamId)
          .map((id) => nameById.get(id) ?? ""),
      }))
      .sort((a, b) => (place.get(a.teamId) ?? Infinity) - (place.get(b.teamId) ?? Infinity) || 0),
    tied: voteTie(table),
    toFinish: voteMailTargets("finish", current, entries, now).length,
    toNudge: voteMailTargets("nudge", current, entries, now).length,
    toInvite: voteMailTargets("invite", current, entries, now).length,
    toRemind: voteMailTargets("reminder", current, entries, now).length,
    replyTo: EMAIL_TO_ADMIN,
  }
}

export async function GET(request: NextRequest) {
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response
  const context = await loadVoteContext(request.nextUrl.searchParams.get("cohort"))
  // Not an error: most events are judged, and the tab says so.
  return NextResponse.json({ success: true, data: context ? await load(context) : null })
}

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const check = await checkApiPermission("impact-lab", "edit")
  if (!check.authorized) return check.response

  const cohort = request.nextUrl.searchParams.get("cohort")
  const context = await loadVoteContext(cohort)
  if (!context) return fail(404, "This event has no builders' vote.")
  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return fail(400, "Set when voting closes.")
  const body = parsed.data
  if (body.action === "times") {
    // Without it entries never close, and a vote that waits for that never opens.
    if (!context.entriesCloseAt) return fail(400, "First set when entries close, in the Submissions tab.")
    if (Date.parse(body.closeAt) <= context.entriesCloseAt.getTime()) {
      return fail(400, "Voting opens when entries close, so it has to close after that.")
    }
  }

  const { runId } = context
  const refused = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const vote = extractVote(fresh?.result)
    if (!fresh || (!vote && body.action !== "times")) return fail(409, "Set the times first.")
    const next: PeerVote = vote ?? emptyVote()
    if (body.action === "times") {
      next.openAt = vote?.openAt || new Date().toISOString()
      next.closeAt = new Date(body.closeAt).toISOString()
      next.needsProof = body.needsProof
    } else if (body.action === "close") {
      const now = new Date().toISOString()
      if (Date.parse(next.closeAt) > Date.parse(now)) next.closeAt = now
    } else {
      if (!(await loadEntered(context, tx)).some((entry) => entry.teamId === body.teamId)) return fail(404, "That entry is not in this event.")
      const rest = next.excluded.filter((id) => id !== body.teamId)
      next.excluded = body.excluded ? [...rest, body.teamId] : rest
    }
    await writeRunResult(tx, runId, { ...(fresh.result as object), vote: next })
    return null
  })
  if (refused) return refused

  await logAudit({
    userId: check.user.id,
    userName: check.user.name,
    userEmail: check.user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { vote: body },
    ...getRequestMetadata(request),
  })
  const after = await loadVoteContext(cohort)
  return NextResponse.json({ success: true, data: after ? await load(after) : null })
}
