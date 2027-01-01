import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { withCsrfProtection } from "@/lib/csrf"
import { rateLimit, type RateLimitConfig } from "@/lib/rate-limit"
import { editCodeMatches, encodeEntrySession, ENTRY_COOKIE, ENTRY_SESSION_MAX_AGE_SECONDS, readEntrySession } from "@/lib/impact-lab/entry-access"
import { ballotProblem, extractVote, onBallot, picksNeeded, votePhase, type VotePhase } from "@/lib/impact-lab/peer-vote"
import { readLockedRun, withRunLock, writeRunResult } from "@/lib/impact-lab/run-lock"
import { findBuilder, findBuilderById, loadEntryRun, retryWhenBusy } from "@/lib/impact-lab/short-entry"
import {
  decodeVoteAccess,
  encodeVoteAccess,
  orderForVoter,
  readLinkedSession,
  VOTE_ACCESS_MAX_AGE_SECONDS,
  VOTE_COOKIE,
} from "@/lib/impact-lab/vote-access"
import { hasProof, loadEntered, loadVoteContext, setShared, voterTeamId, type VoteContext } from "@/lib/impact-lab/vote-store"

/**
 * The builders' vote, for a phone with no account.
 *
 * GET reads what this builder may see, PUT signs them in (the key from their
 * emailed link, or their email and edit code), POST sends a ballot or their
 * choice about sharing their answers, DELETE signs them out.
 *
 * Nobody can vote as someone else: the voter always comes from a signed
 * cookie, never from the request. Emails and edit codes are never returned,
 * and nobody's answers are until that builder has agreed to it.
 */

/** Sized for many builders behind one phone network's address. */
const VOTE_LIMIT: RateLimitConfig = { name: "impact-lab-vote", maxRequests: 3000, windowInSeconds: 600 }

/** Guesses at one person's edit code. */
function editCodeLimit(cohort: string, email: string): RateLimitConfig {
  return {
    name: "impact-lab-vote-edit-code",
    maxRequests: 10,
    windowInSeconds: 900,
    identifier: () => `${cohort}:${email}`,
    // The key holds an email address; keep it out of the analytics store.
    analytics: false,
  }
}

export interface VoteEntry {
  id: string
  name: string
  projectName: string
  /** Null until this builder lets the other builders read them. */
  answers: { heading: string; text: string }[] | null
  links: { label: string; url: string }[]
}

export interface VoteView {
  phase: VotePhase
  now: string
  openAt: string
  closeAt: string
  /** While entries can still be added to. */
  entriesCloseAt: string | null
  /** Set once an organiser has published the result. */
  winner: { name: string; projectName: string } | null
  /** Points for first, second, third. */
  points: readonly number[]
  picksNeeded: number
  me: { name: string; projectName: string; shared: boolean | null; onBallot: boolean; hasProof: boolean } | null
  /** Empty until the vote opens, and for anyone who cannot vote. */
  entries: VoteEntry[]
  picks: string[]
  sentAt: string | null
}

function fail(status: number, error: string, code?: string): NextResponse {
  return NextResponse.json({ success: false, error, ...(code ? { code } : {}) }, { status })
}

const NOT_OPEN: Record<Exclude<VotePhase, "open">, string> = {
  before: "Voting is not open yet.",
  closed: "Voting is closed.",
}

async function resolve(request: NextRequest) {
  const limited = await rateLimit(request, VOTE_LIMIT)
  if (!limited.success) return fail(429, "Too many people at once. Try again in a moment.")
  const context = await loadVoteContext(request.nextUrl.searchParams.get("cohort"))
  return context?.vote ? { ...context, vote: context.vote } : fail(404, "There is no vote for this event.")
}

type Ready = VoteContext & { vote: NonNullable<VoteContext["vote"]> }

async function view(context: Ready, teamId: string | null): Promise<VoteView> {
  const { event, format, runId, teams, vote } = context
  const now = new Date()
  const phase = votePhase(vote, now)
  const rows = teamId
    ? await prisma.impactLabSubmission.findMany({
        where: { runId },
        select: {
          teamId: true,
          projectName: true,
          ...Object.fromEntries(format.shortEntry.proofs.map((proof) => [proof.field, true])),
          ...Object.fromEntries(format.shortEntry.questions.map((q) => [q.field, true])),
        },
      })
    : []
  const byId = new Map(rows.map((row) => [row.teamId, row as typeof row & Record<string, unknown>]))
  const nameById = new Map(teams.map((team) => [team.id, team.name]))
  const own = teamId ? byId.get(teamId) : undefined
  const ballot = onBallot(
    rows.map((row) => ({ teamId: row.teamId, hasProof: hasProof(row, format.shortEntry) })),
    vote
  )
  const canVote = own !== undefined && ballot.includes(own.teamId)

  const entries =
    teamId && canVote && phase === "open"
      ? orderForVoter(teamId, ballot.filter((id) => id !== teamId)).map((id): VoteEntry => {
          const row = byId.get(id)!
          const open = vote.shared[id] === true
          return {
            id,
            name: nameById.get(id) ?? "",
            projectName: row.projectName,
            answers: open
              ? format.shortEntry.questions.map((q) => ({ heading: q.heading, text: String(row[q.field] ?? "") }))
              : null,
            links: open
              ? format.shortEntry.proofs.flatMap((proof) => {
                  const url = row[proof.field]
                  return typeof url === "string" && url !== "" ? [{ label: proof.open, url }] : []
                })
              : [],
          }
        })
      : []
  const mine = canVote && teamId ? vote.ballots[teamId] : undefined
  return {
    phase,
    now: now.toISOString(),
    openAt: vote.openAt,
    closeAt: vote.closeAt,
    entriesCloseAt:
      event.status === "LIVE" && context.entriesCloseAt && now < context.entriesCloseAt
        ? context.entriesCloseAt.toISOString()
        : null,
    winner: context.published ? ((await loadEntryRun(event.cohort))?.winner ?? null) : null,
    points: format.peerVote.points,
    picksNeeded: picksNeeded(format.peerVote.points.length, ballot.length),
    me:
      teamId && own
        ? { name: nameById.get(teamId) ?? "", projectName: own.projectName, shared: vote.shared[teamId] ?? null, onBallot: canVote, hasProof: hasProof(own, format.shortEntry) }
        : null,
    entries,
    // A pick taken off the ballot since is dropped, so the page asks for another.
    picks: (mine?.picks ?? []).filter((id) => ballot.includes(id)),
    sentAt: mine?.at ?? null,
  }
}

const ok = (data: VoteView) => NextResponse.json({ success: true, data })

export async function GET(request: NextRequest) {
  const context = await resolve(request)
  if (context instanceof NextResponse) return context
  const { cohort } = context.event
  const data = await view(context, await voterTeamId(cohort, context.teams))
  const response = ok(data)
  // The entry cookie lasts a day and the voting one a week. Without this, "Change
  // my entry" would open an empty form the day after the link was first used.
  // Never in place of another builder's entry open on the same phone.
  const linked = data.me ? await readLinkedSession(cohort) : null
  const held = linked ? await readEntrySession(cohort) : null
  if (linked && (!held || held.participantId === linked)) {
    const row = await findBuilderById(cohort, linked)
    if (row && held?.entryKey !== row.entryKey) setEntryCookie(response, cohort, row.id, row.entryKey)
  }
  return response
}

const COOKIE = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" } as const

function setEntryCookie(response: NextResponse, cohort: string, participantId: string, entryKey: string | null) {
  response.cookies.set(ENTRY_COOKIE, encodeEntrySession(cohort, participantId, entryKey), {
    ...COOKIE,
    maxAge: ENTRY_SESSION_MAX_AGE_SECONDS,
  })
}

const signInSchema = z.union([
  z.object({ key: z.string().min(1).max(1000) }),
  z.object({
    email: z.string().max(254).transform((v) => v.trim().toLowerCase()),
    editCode: z.string().min(1).max(20),
  }),
])

export async function PUT(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const context = await resolve(request)
  if (context instanceof NextResponse) return context
  const { cohort } = context.event
  const body = signInSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return fail(400, "Enter your email and your edit code.")

  let participantId: string | null
  let entryKey: string | null
  if ("key" in body.data) {
    participantId = decodeVoteAccess("vote-link", body.data.key, cohort)
    if (!participantId) return fail(401, "That link has expired or is not complete. Ask for a new one below.", "BAD_LINK")
    entryKey = (await findBuilderById(cohort, participantId))?.entryKey ?? null
  } else {
    const { email, editCode } = body.data
    if (!(await rateLimit(request, editCodeLimit(cohort, email))).success) {
      return fail(429, "Too many tries for this email. Wait 15 minutes, or ask for a link by email.")
    }
    const id = await findBuilder(cohort, email)
    const row = id ? await findBuilderById(cohort, id) : null
    // One message for both cases, so this cannot be used to learn who entered.
    if (!row || !editCodeMatches(cohort, row.id, row.entryKey, editCode)) {
      return fail(401, "That email and edit code do not match. Use the newest code, or ask for a link by email.")
    }
    participantId = row.id
    entryKey = row.entryKey
  }

  const teamId = context.teams.find((team) => team.memberIds.includes(participantId))?.id ?? null
  const data = await view(context, teamId)
  if (!data.me) return fail(403, "Only builders who sent an entry can vote, and there is none under that email.")
  const response = ok(data)
  response.cookies.set(VOTE_COOKIE, encodeVoteAccess("key" in body.data ? "vote-session-by-link" : "vote-session", cohort, participantId), {
    ...COOKIE,
    maxAge: VOTE_ACCESS_MAX_AGE_SECONDS,
  })
  // Both ways in prove the entry is theirs, so its form opens too, without a
  // code to look for. The key is not changed: their other phone stays signed in.
  setEntryCookie(response, cohort, participantId, entryKey)
  return response
}

const sendSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("ballot"), picks: z.array(z.string().min(1).max(64)).max(10) }),
  z.object({ action: z.literal("share"), share: z.boolean() }),
])

export async function POST(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const context = await resolve(request)
  if (context instanceof NextResponse) return context
  const { event, format, runId } = context
  const teamId = await voterTeamId(event.cohort, context.teams)
  if (!teamId) return fail(401, "Open your voting link first.", "SIGNED_OUT")
  const body = sendSchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return fail(400, "That did not send. Reload the page and try again.")
  const sent = body.data

  if (sent.action === "share") {
    const refused = await setShared(context, teamId, sent.share)
    if (refused === "closed") return fail(403, NOT_OPEN.closed, "NOT_OPEN")
    if (refused) return fail(403, "Only builders who sent an entry can choose this.")
  }

  // Everything is checked again under the lock: an organiser may have closed
  // the vote or taken an entry off it while this phone was open.
  const refused = sent.action === "ballot" && await retryWhenBusy(() =>
    withRunLock(runId, async (tx) => {
      const fresh = await readLockedRun(tx, runId)
      const vote = extractVote(fresh?.result)
      if (!fresh || !vote) return fail(404, "There is no vote for this event.")
      const phase = votePhase({ openAt: context.vote.openAt, closeAt: vote.closeAt }, new Date())
      const entered = await loadEntered(context, tx)
      if (!entered.some((entry) => entry.teamId === teamId)) return fail(403, "Only builders who sent an entry can vote.")

      if (phase !== "open") return fail(403, NOT_OPEN[phase], "NOT_OPEN")
      const ballot = onBallot(entered, vote)
      const problem = ballotProblem(teamId, sent.picks, ballot, picksNeeded(format.peerVote.points.length, ballot.length))
      if (problem) return fail(400, problem)
      vote.ballots[teamId] = { picks: sent.picks, at: new Date().toISOString() }
      await writeRunResult(tx, runId, { ...(fresh.result as object), vote })
      return null
    })
  )
  if (refused) return refused

  const after = await loadVoteContext(event.cohort)
  return after?.vote ? ok(await view({ ...after, vote: after.vote }, teamId)) : fail(404, "There is no vote for this event.")
}

/** Sign this phone out, for a phone or laptop two builders share. */
export async function DELETE(request: NextRequest) {
  const csrfError = withCsrfProtection(request)
  if (csrfError) return csrfError
  const response = NextResponse.json({ success: true })
  // The entry cookie too: it would sign the same builder straight back in.
  for (const name of [VOTE_COOKIE, ENTRY_COOKIE]) response.cookies.set(name, "", { path: "/", maxAge: 0 })
  return response
}
