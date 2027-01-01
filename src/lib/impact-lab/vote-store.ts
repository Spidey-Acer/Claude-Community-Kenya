/** Reads the builders' vote for a cohort, and works out which builder is asking. */

import { prisma } from "@/lib/prisma"
import type { Team } from "@/lib/matching"
import { batched } from "./batched"
import { readEntrySession } from "./entry-access"
import { formatForCohort, type EventFormat, type ShortEntryFormat } from "./event-format"
import { validCohort } from "./event-lifecycle"
import { getEventByCohort, type EventRecord } from "./event-store"
import { extractFrozenTeams } from "./member"
import { extractVote, voteOpensAt, votePhase, type Entered, type PeerVote } from "./peer-vote"
import { readLockedRun, withRunLock, writeRunResult } from "./run-lock"
import { findBuilderById, retryWhenBusy } from "./short-entry"
import { findTeamFor } from "./submission-state"
import { readVoteSession } from "./vote-access"

export interface VoteContext {
  event: EventRecord
  format: EventFormat & { peerVote: NonNullable<EventFormat["peerVote"]>; shortEntry: NonNullable<EventFormat["shortEntry"]> }
  runId: string
  teams: Team[]
  published: boolean
  /** When entries close. Voting waits for it. */
  entriesCloseAt: Date | null
  /** Null until an organiser sets the times. Its `openAt` is when voting can really start. */
  vote: PeerVote | null
}

/** The event behind a `?cohort=` value, when its builders may vote and it has a final run. */
export async function loadVoteContext(raw: string | null): Promise<VoteContext | null> {
  const cohort = validCohort(raw)
  const format = cohort ? formatForCohort(cohort) : null
  if (!cohort || !format?.peerVote || !format.shortEntry) return null
  const [event, run] = await Promise.all([
    getEventByCohort(cohort),
    prisma.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true },
      orderBy: { createdAt: "desc" },
      select: { id: true, result: true, resultsPublishedAt: true, submissionsCloseAt: true },
    }),
  ])
  if (!event || !run) return null
  const vote = extractVote(run.result)
  const openAt = vote && voteOpensAt(vote, run.submissionsCloseAt)
  return {
    event,
    format: { ...format, peerVote: format.peerVote, shortEntry: format.shortEntry },
    runId: run.id,
    teams: extractFrozenTeams(run.result) ?? [],
    published: run.resultsPublishedAt !== null,
    entriesCloseAt: run.submissionsCloseAt,
    vote: vote && openAt ? { ...vote, openAt } : null,
  }
}

/** Whether a saved entry has any of the event's proof links. */
export function hasProof(row: Partial<Record<string, unknown>>, format: ShortEntryFormat): boolean {
  return format.proofs.some((proof) => Boolean(row[proof.field]))
}

/** Every sent entry. A builder who only signed in has no row here. */
export async function loadEntered(
  { runId, format }: Pick<VoteContext, "runId" | "format">,
  client: Pick<typeof prisma, "impactLabSubmission"> = prisma
): Promise<Entered[]> {
  const rows = await client.impactLabSubmission.findMany({
    where: { runId },
    select: { teamId: true, videoUrl: true, demoUrl: true, repoUrl: true, slidesUrl: true },
  })
  return rows.map((row) => ({ teamId: row.teamId, hasProof: hasProof(row, format.shortEntry) }))
}

/**
 * The team id of the builder on this phone, or null. An emailed link (the vote
 * cookie) wins over the phone that typed the entry, since it is the later and
 * better proof of who is holding it.
 */
export async function voterTeamId(cohort: string, teams: Team[]): Promise<string | null> {
  const linked = await readVoteSession(cohort)
  if (linked) return findTeamFor(teams, linked)?.teamId ?? null
  const session = await readEntrySession(cohort)
  const builder = session ? await findBuilderById(cohort, session.participantId) : null
  if (!builder || builder.entryKey !== session?.entryKey) return null
  return findTeamFor(teams, builder.id)?.teamId ?? null
}

type ShareResult = "saved" | "no-vote" | "no-entry" | "closed"
type ShareContext = Pick<VoteContext, "runId" | "format">

/** Answers waiting to be written, per run: at the closing minute they go together, not one lock each. */
const shareQueues = new Map<string, (key: string) => Promise<ShareResult | undefined>>()
const asked = new Map<string, { teamId: string; share: boolean }>()
let lastKey = 0

function shareQueue(context: ShareContext) {
  let queue = shareQueues.get(context.runId)
  if (!queue) {
    queue = batched((keys) => retryWhenBusy(() => writeShares(context, keys)))
    shareQueues.set(context.runId, queue)
  }
  return queue
}

/** In the order they were asked, so a change of mind ends where it should. */
async function writeShares(context: ShareContext, keys: string[]): Promise<Map<string, ShareResult>> {
  return withRunLock(context.runId, async (tx) => {
    const results = new Map<string, ShareResult>()
    const fresh = await readLockedRun(tx, context.runId)
    const vote = extractVote(fresh?.result)
    if (!fresh || !vote) return new Map(keys.map((key) => [key, "no-vote"]))
    const entered = new Set((await loadEntered(context, tx)).map((entry) => entry.teamId))
    const over = votePhase(vote, new Date()) === "closed"
    for (const key of keys) {
      const answer = asked.get(key)
      if (!answer || !entered.has(answer.teamId)) results.set(key, "no-entry")
      // Taking answers back must always work. Showing them stops with the vote.
      else if (answer.share && over) results.set(key, "closed")
      else {
        vote.shared[answer.teamId] = answer.share
        results.set(key, "saved")
      }
    }
    await writeRunResult(tx, context.runId, { ...(fresh.result as object), vote })
    return results
  })
}

/**
 * Record one builder's own answer about who may read their entry. The caller
 * proves who is asking. Returns why it was refused, or null once it is saved.
 */
export async function setShared(
  context: ShareContext,
  teamId: string,
  share: boolean
): Promise<Exclude<ShareResult, "saved"> | null> {
  const key = String(++lastKey)
  asked.set(key, { teamId, share })
  try {
    const result = (await shareQueue(context)(key)) ?? "no-vote"
    return result === "saved" ? null : result
  } finally {
    asked.delete(key)
  }
}
