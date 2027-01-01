/** Reads the builders' vote for a cohort, and works out which builder is asking. */

import { prisma } from "@/lib/prisma"
import type { Team } from "@/lib/matching"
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

/**
 * Record one builder's own answer about who may read their entry. The caller
 * proves who is asking. Returns why it was refused, or null once it is saved.
 *
 * Taking answers back must always work. Showing them stops with the vote.
 */
export async function setShared(
  context: Pick<VoteContext, "runId" | "format">,
  teamId: string,
  share: boolean
): Promise<"no-vote" | "no-entry" | "closed" | null> {
  return retryWhenBusy(() =>
    withRunLock(context.runId, async (tx) => {
      const fresh = await readLockedRun(tx, context.runId)
      const vote = extractVote(fresh?.result)
      if (!fresh || !vote) return "no-vote"
      if (!(await loadEntered(context, tx)).some((entry) => entry.teamId === teamId)) return "no-entry"
      if (share && votePhase(vote, new Date()) === "closed") return "closed"
      vote.shared[teamId] = share
      await writeRunResult(tx, context.runId, { ...(fresh.result as object), vote })
      return null
    })
  )
}
