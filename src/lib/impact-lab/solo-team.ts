/**
 * Solo placement: lets a registered participant submit without an organiser
 * matching step, for cohorts that opt in via `soloPlacement` in
 * `submission-requirements.ts`.
 *
 * A submission is keyed on (runId, teamId) and the submission route refuses
 * anyone who is not on a team in the cohort's final run. For a one-evening
 * build with no matching, this helper puts a registered participant who is on
 * no team into a new team of one in that final run, creating the run when the
 * cohort has none. A team of 2-4 submits once and names teammates in the
 * description, so nobody else is moved or merged.
 *
 * Concurrency: dozens of people can arrive in the same minute.
 *  - Existing run: `withRunLock` row-locks it, each request re-reads the fresh
 *    roster before appending, so no write is lost and nobody is placed twice.
 *  - No run yet: a transaction-scoped Postgres advisory lock keyed on the
 *    cohort serialises creation, so only one final run is ever made (the
 *    partial unique index on isFinal is the backstop). Losers fall through to
 *    the existing-run path.
 *
 * Team ids are `solo-<participantId>`: unique per participant and never
 * recycled (a numeric suffix is added if that id is somehow already taken).
 * Only the caller's own participant id is ever placed; the caller derives it
 * from the signed-in session.
 */

import { prisma } from "@/lib/prisma"
import { DEFAULT_SETTINGS } from "@/lib/matching"
import type { MatchParticipant, MatchResult, ScoreBreakdown, Team } from "@/lib/matching"
import type { ImpactLabParticipant } from "@/generated/prisma/client"
import { extractFrozenTeams } from "./member"
import { toMatchParticipant } from "./mappers"
import { RUN_TRANSACTION, withRunLock } from "./run-lock"
import { extractUnassignedIds, type TeamWithLeader } from "./roster"
import { findTeamFor } from "./submission-state"
import { formatForCohort } from "./event-format"
import { submissionRequirementsForCohort } from "./submission-requirements"
import { nextFreeTeamName } from "./team-names"
import { resolveTrack, type Track } from "./tracks"

/** What `ensureSoloTeam` did, for callers that care and for tests. */
export type SoloPlacementOutcome =
  | "not_applicable" // cohort has not opted in; nothing was read or written
  | "already_placed" // caller is already on a team; nothing was written
  | "placed" // a team of one was added (or the run was created with it)
  | "skipped" // caller has no participant row, or the final run is unreadable

export interface SoloPlacementInput {
  cohort: string
  participantId: string
  /** The event's tracks, used to pick the team's trackKey from the person's interests. */
  tracks: Track[]
}

/** Solo teams carry no computed score; same convention as pre-formed teams. */
const ZERO_SCORE: ScoreBreakdown = { total: 0, dimensions: [], penalties: [], penaltyTotal: 0 }

const SOLO_RUN_NAME = "Open submissions (solo placement)"
const SOLO_RUN_NOTES =
  "Created automatically for a cohort with no organiser matching step: each " +
  "registered participant is placed in a team of one on first visit."

/** Pick a team id for this participant that no existing team uses. */
function uniqueTeamId(participantId: string, takenIds: Set<string>): string {
  const base = `solo-${participantId}`
  if (!takenIds.has(base)) return base
  let suffix = 2
  while (takenIds.has(`${base}-${suffix}`)) suffix++
  return `${base}-${suffix}`
}

/**
 * A team of one satisfying `Team` and `extractFrozenTeams`.
 *
 * The name is made unique within the run: two people can share a full name,
 * and judges only see the name. `track` is set for a night with one group of
 * solo entries, because a team with neither a `trackKey` nor a `track` has its
 * track parsed out of its name, and "Anne-Marie" would land in track "Marie".
 */
function buildSoloTeam(
  participant: ImpactLabParticipant,
  tracks: Track[],
  existing: readonly Team[]
): TeamWithLeader & { track?: string } {
  const trackKey = resolveTrack(tracks, participant.interests)
  const shortEntry = formatForCohort(participant.cohort).shortEntry
  const name = shortEntry ? participant.fullName : `${participant.fullName}'s team`
  return {
    id: uniqueTeamId(participant.id, new Set(existing.map((t) => t.id))),
    name: nextFreeTeamName(name, existing),
    memberIds: [participant.id],
    locked: true,
    leaderId: participant.id,
    score: ZERO_SCORE,
    ...(trackKey ? { trackKey } : shortEntry ? { track: shortEntry.groupLabel } : {}),
  }
}

/** The cohort's final run, newest first (same lookup the member routes use). */
function findFinalRun(cohort: string) {
  return prisma.impactLabMatchRun.findFirst({
    where: { cohort, isFinal: true },
    orderBy: { createdAt: "desc" },
    select: { id: true, result: true },
  })
}

/** The people's teams of one, in order, each named against everyone before it. */
function buildSoloTeams(
  participants: readonly ImpactLabParticipant[],
  tracks: Track[],
  existing: readonly Team[]
): Team[] {
  const added: Team[] = []
  for (const participant of participants) {
    added.push(buildSoloTeam(participant, tracks, [...existing, ...added]))
  }
  return added
}

/**
 * Create the cohort's final run holding these people's teams (none is fine).
 * Returns null when another request created a final run first (caller then
 * appends to it).
 */
async function createFinalRun(
  cohort: string,
  participants: readonly ImpactLabParticipant[],
  tracks: Track[]
): Promise<{ id: string; teams: Team[] } | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`impact-lab-solo-run:${cohort}`}))`
    const existing = await tx.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true },
      select: { id: true },
    })
    if (existing) return null

    const teams = buildSoloTeams(participants, tracks, [])
    const settings = { ...DEFAULT_SETTINGS, tracks }
    const result: MatchResult = {
      teams,
      unassignedIds: [],
      warnings: [],
      averageScore: 0,
      settingsUsed: settings,
    }
    const run = await tx.impactLabMatchRun.create({
      data: {
        cohort,
        name: SOLO_RUN_NAME,
        notes: SOLO_RUN_NOTES,
        isFinal: true,
        settings: JSON.parse(JSON.stringify(settings)),
        result: JSON.parse(JSON.stringify(result)),
        participantsSnapshot: JSON.parse(JSON.stringify(participants.map(toMatchParticipant))),
      },
      select: { id: true },
    })
    return { id: run.id, teams }
  }, RUN_TRANSACTION)
}

/**
 * Append a team of one for each person not yet on one, under the run's row
 * lock. Returns every team now in the run, or null when it cannot be read.
 */
async function appendToRun(
  runId: string,
  participants: readonly ImpactLabParticipant[],
  tracks: Track[]
): Promise<{ teams: Team[]; addedIds: Set<string> } | null> {
  return withRunLock(runId, async (tx) => {
    const run = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: { result: true, participantsSnapshot: true },
    })
    const teams = extractFrozenTeams(run?.result)
    if (!run || !teams) return null
    // Re-checked under the lock: a concurrent request may have placed them.
    const unplaced = participants.filter((p) => !findTeamFor(teams, p.id))
    const addedIds = new Set(unplaced.map((p) => p.id))
    if (unplaced.length === 0) return { teams, addedIds }

    const allTeams = [...teams, ...buildSoloTeams(unplaced, tracks, teams)]
    const snapshot = Array.isArray(run.participantsSnapshot)
      ? (run.participantsSnapshot as unknown as MatchParticipant[])
      : []
    const known = new Set(snapshot.map((p) => p.id))
    // One write, not two: everyone else saving is queued on this lock, so each
    // trip to the database made while holding it is paid by the whole room.
    await tx.impactLabMatchRun.update({
      where: { id: runId },
      data: JSON.parse(
        JSON.stringify({
          result: {
            ...(run.result as Record<string, unknown>),
            teams: allTeams,
            unassignedIds: extractUnassignedIds(run.result).filter((id) => !addedIds.has(id)),
          },
          participantsSnapshot: [
            ...snapshot,
            ...unplaced.filter((p) => !known.has(p.id)).map(toMatchParticipant),
          ],
        })
      ),
    })
    return { teams: allTeams, addedIds }
  })
}

/** Where someone's team of one is. */
export interface SoloPlace {
  outcome: Exclude<SoloPlacementOutcome, "not_applicable" | "skipped">
  runId: string
  teamId: string
  teamName: string
}

/**
 * Ensure each person is on a team in their cohort's final run, in one write
 * however many there are. Idempotent; never moves anyone already on a team
 * and never edits another team. People who cannot be placed (no participant
 * row, or an unreadable run) are missing from the answer.
 */
export async function ensureSoloTeams(input: {
  cohort: string
  participantIds: readonly string[]
  tracks: Track[]
}): Promise<Map<string, SoloPlace>> {
  const { cohort, participantIds, tracks } = input
  const places = new Map<string, SoloPlace>()
  if (!submissionRequirementsForCohort(cohort).soloPlacement) return places
  const note = (runId: string, teams: Team[], addedIds: ReadonlySet<string>) => {
    for (const id of participantIds) {
      const team = findTeamFor(teams, id)
      const outcome = addedIds.has(id) ? "placed" : "already_placed"
      if (team && !places.has(id)) places.set(id, { outcome, runId, ...team })
    }
  }

  let run = await findFinalRun(cohort)
  if (run) {
    const teams = extractFrozenTeams(run.result)
    if (!teams) return places
    note(run.id, teams, new Set())
  }
  const missing = participantIds.filter((id) => !places.has(id))
  if (missing.length === 0) return places

  const participants = await prisma.impactLabParticipant.findMany({
    where: { id: { in: missing }, cohort },
    orderBy: { createdAt: "asc" },
  })
  if (participants.length === 0) return places

  if (!run) {
    const created = await createFinalRun(cohort, participants, tracks)
    if (created) {
      note(created.id, created.teams, new Set(missing))
      return places
    }
    run = await findFinalRun(cohort)
    if (!run) return places
  }
  const appended = await appendToRun(run.id, participants, tracks)
  if (appended) note(run.id, appended.teams, appended.addedIds)
  return places
}

/**
 * `ensureSoloTeams` for one person. Every cohort that has not opted in
 * returns "not_applicable" before touching the database.
 */
export async function ensureSoloTeam(input: SoloPlacementInput): Promise<SoloPlacementOutcome> {
  const { cohort, participantId, tracks } = input
  if (!submissionRequirementsForCohort(cohort).soloPlacement) return "not_applicable"
  const places = await ensureSoloTeams({ cohort, participantIds: [participantId], tracks })
  return places.get(participantId)?.outcome ?? "skipped"
}

/**
 * Create an opted-in cohort's empty final run ahead of the night, so the
 * closing time and the judges' names, which are stored on that run, can be set
 * before the first builder enters. Returns false when a run already exists.
 */
export async function openSoloRun(cohort: string, tracks: Track[]): Promise<boolean> {
  if (!submissionRequirementsForCohort(cohort).soloPlacement) return false
  return (await createFinalRun(cohort, [], tracks)) !== null
}
