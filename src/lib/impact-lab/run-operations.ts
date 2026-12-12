import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import type { ApiUser } from "@/lib/rbac"
import { prisma } from "@/lib/prisma"
import { logAudit, getRequestMetadata } from "@/lib/audit-log"
import { extractFrozenTeams } from "@/lib/impact-lab/teams/member"
import {
  addTeam,
  extractUnassignedIds,
  numberMissingTables,
  placeParticipant,
  readMaxTeamSize,
  readSettingsTracks,
  renameTeamsByTable,
  type Judge,
  type JudgeSignInMode,
  type OnStage,
} from "@/lib/impact-lab/teams/roster"
import { isTeamNameTaken } from "@/lib/impact-lab/teams/team-names"
import { readLockedRun, withRunLock, writeRunResult } from "@/lib/impact-lab/run-lock"
import {
  applyShowcasePatch,
  COMMENDATION_MAX,
  isResultsSnapshot,
  mergeCommendations,
} from "@/lib/impact-lab/results/results"
import { getEventByCohort } from "@/lib/impact-lab/events/event-store"

export const moveSchema = z.object({
  participantId: z.string().min(1).max(64),
  toTeamId: z.string().min(1).max(40).nullable(),
})

export const tableSchema = z.object({
  teamId: z.string().min(1).max(40),
  table: z.number().int().min(1).max(200).nullable(),
})

/** A new team built by hand at the admin desk — see `handleAddTeam`. */
export const addTeamSchema = z.object({
  name: z.string().trim().min(1).max(120),
  memberIds: z.array(z.string().min(1).max(64)).min(1).max(20),
  trackKey: z.string().min(1).max(40).optional(),
})

/** One team's corrected track, as the admin desk sends it. */
const teamTrackSchema = z.object({
  teamId: z.string().min(1).max(40),
  trackKey: z.string().min(1).max(40),
})

/** Batched so a full set of corrections is one audited write, not several. */
export const setTeamTracksSchema = z.array(teamTrackSchema).min(1).max(50)

// `teamId: null` clears the stage. Its own object (rather than a bare nullable
// string) so `onStage` can be told apart from "field absent" in the same way
// `move` and `table` are — see the branch comments on `updateSchema` below.
export const onStageSchema = z.object({
  teamId: z.string().min(1).max(40).nullable(),
})

// participantsSnapshot is deliberately omitted — it holds every participant's
// email + blockedTeammates (including non-consenting people) and is only
// needed server-side for the final-teams export, never by the client.
export const RUN_SELECT = {
  id: true,
  cohort: true,
  name: true,
  notes: true,
  isFinal: true,
  settings: true,
  result: true,
  explanations: true,
  createdById: true,
  createdAt: true,
  // So the admin desk can render the current close/reopen state without a
  // second round trip — see `handleCloseJudging`.
  judgingClosedAt: true,
  // So the export panel can render the organiser's own door count without a
  // second round trip — see `handleSetCheckedIn`.
  checkedInRecorded: true,
  // So the Cards tab can read (and the door-count field's own pattern shows
  // it may) the organiser's showcase consent without a second round trip —
  // see `handleSetShowcase`. Safe to include here, unlike
  // `participantsSnapshot` above: this route is already gated on the `edit`
  // permission, and `resultsSnapshot` carries no participant email or
  // blockedTeammates data.
  resultsSnapshot: true,
} as const

/**
 * Move (or unassign, or place a currently-unassigned participant onto) one
 * participant within a run's roster, from the admin desk. Works on any run,
 * not just the final one — an organiser fixing a draft run before it goes
 * final needs this too, and `placeParticipant` already keeps `teams` and
 * `unassignedIds` consistent regardless of `isFinal`. Refused with 409 once
 * results are published, like `handleAddTeam`.
 */
export async function handleMove(
  request: NextRequest,
  runId: string,
  cohort: string,
  move: z.infer<typeof moveSchema>,
  resultsPublished: boolean,
  user: ApiUser
): Promise<NextResponse> {
  // Checked before anything else (including the lock): the published snapshot
  // is immutable, so a roster edit after it would silently diverge from what
  // members were told. Same refusal as `handleAddTeam`.
  if (resultsPublished) {
    return NextResponse.json(
      { success: false, error: "Results are published — teams can no longer change." },
      { status: 409 }
    )
  }

  const { participantId, toTeamId } = move

  const participant = await prisma.impactLabParticipant.findFirst({
    where: { id: participantId, cohort },
    select: { id: true },
  })
  if (!participant) {
    return NextResponse.json({ success: false, error: "Participant not found" }, { status: 404 })
  }

  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }
    if (toTeamId !== null && !teams.some((t) => t.id === toTeamId)) {
      return { status: "unknown_team" as const }
    }

    const fromTeamId = teams.find((t) => t.memberIds.includes(participantId))?.id ?? null
    const maxTeamSize = readMaxTeamSize(fresh?.settings)
    const unassignedIds = extractUnassignedIds(fresh?.result)
    const placement = placeParticipant({ teams, unassignedIds }, participantId, toTeamId, maxTeamSize)
    if (placement.status === "too_large") return { status: "too_large" as const }

    await writeRunResult(tx, runId, {
      ...(fresh?.result as object),
      teams: placement.state.teams,
      unassignedIds: placement.state.unassignedIds,
    })

    return { status: "ok" as const, fromTeamId, warning: placement.warning }
  })

  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to edit" },
      { status: 400 }
    )
  }
  if (outcome.status === "unknown_team") {
    return NextResponse.json(
      { success: false, error: "That team does not belong to this run" },
      { status: 400 }
    )
  }
  if (outcome.status === "too_large") {
    return NextResponse.json({ success: false, error: "That team is already full" }, { status: 400 })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { move: { participantId, fromTeamId: outcome.fromTeamId, toTeamId } },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: { ...updated, warning: outcome.warning } })
}

/**
 * Add a new team to a run for people who have no team yet — typically late
 * registrations after "Finalize teams". Judging, the judge roster and the
 * member dashboard all read teams from this run's `result`, so the team is
 * judgeable the moment it is written. Refuses anyone already on a team (see
 * `addTeam`) and, once results are published, refuses outright: the published
 * snapshot is immutable and a team added after it could never appear in it.
 */
export async function handleAddTeam(
  request: NextRequest,
  runId: string,
  cohort: string,
  add: z.infer<typeof addTeamSchema>,
  resultsPublished: boolean,
  user: ApiUser
): Promise<NextResponse> {
  if (resultsPublished) {
    return NextResponse.json(
      { success: false, error: "Results are published — teams can no longer be added." },
      { status: 409 }
    )
  }

  const memberIds = [...new Set(add.memberIds)]
  const found = await prisma.impactLabParticipant.count({ where: { id: { in: memberIds }, cohort } })
  if (found !== memberIds.length) {
    return NextResponse.json({ success: false, error: "Participant not found" }, { status: 404 })
  }

  // Never "team-N": rematch retires those ids for good, and reusing one would
  // reattach a stale submission or score to this team.
  const teamId = `added-${randomUUID().slice(0, 8)}`

  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }

    // A tracked run judges and announces per track, so a new team must name one.
    const tracks = readSettingsTracks(fresh?.settings)
    if (tracks.length > 0 && !tracks.some((t) => t.key === add.trackKey)) {
      return { status: "unknown_track" as const }
    }

    // Names must be unique within a run: the judge screens, the leaderboard
    // and the results email all print the name, so two teams sharing one
    // cannot be told apart (the Health Lab, 28 Nov 2026, shipped four pairs).
    if (isTeamNameTaken(add.name, teams)) return { status: "duplicate_name" as const }

    const added = addTeam(
      { teams, unassignedIds: extractUnassignedIds(fresh?.result) },
      { id: teamId, name: add.name, memberIds, trackKey: tracks.length > 0 ? add.trackKey : undefined }
    )
    if (added.status !== "ok") return { status: added.status }

    await writeRunResult(tx, runId, { ...(fresh?.result as object), ...added.state })
    return { status: "ok" as const }
  })

  const refusals: Record<string, [string, number]> = {
    no_teams: ["This run has no frozen teams to edit", 400],
    unknown_track: ["Pick one of this run's tracks for the new team", 400],
    already_on_team: ["Someone you picked is already on a team — nobody is moved by adding a team", 409],
    too_large: ["That team is over the size cap", 400],
    duplicate_name: ["Another team in this run already has that name. Pick a different one", 409],
  }
  if (outcome.status !== "ok") {
    const [error, status] = refusals[outcome.status]
    return NextResponse.json({ success: false, error }, { status })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { addTeam: { teamId, name: add.name, memberIds, trackKey: add.trackKey ?? null } },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Set (or clear) one team's table number within a run's frozen result. Mirrors
 * `handleMove`'s lock/read/write/audit shape exactly — both edit the same
 * `result.teams` JSON under the same run lock.
 */
export async function handleSetTable(
  request: NextRequest,
  runId: string,
  table: z.infer<typeof tableSchema>,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }
    if (!teams.some((t) => t.id === table.teamId)) {
      return { status: "unknown_team" as const }
    }

    const nextTeams = teams.map((t) => (t.id === table.teamId ? { ...t, table: table.table } : t))
    await writeRunResult(tx, runId, { ...(fresh?.result as object), teams: nextTeams })
    return { status: "ok" as const }
  })

  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to edit" },
      { status: 400 }
    )
  }
  if (outcome.status === "unknown_team") {
    return NextResponse.json(
      { success: false, error: "That team does not belong to this run" },
      { status: 400 }
    )
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { table },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Correct one or more teams' `trackKey` after the fact, without renaming them
 * — `renameTeamsByTable` already covers renaming, and mixing the two in one
 * request would leave it ambiguous which name won if a rename landed on a
 * team this same call also re-tracked.
 *
 * Exists because `POST /team/track` (the team's own self-service track
 * change) locks at the submissions deadline: a team that pivoted its build
 * after that point is judged, and would otherwise stay judged, under a
 * `trackKey` its own submission and pitch disagree with. Judging results and
 * the results export both read `trackKey` first (see `resolveTeamTrack`), so
 * a wrong key here misannounces a track winner and mis-groups the export,
 * not just a cosmetic label.
 *
 * Every entry is validated against BOTH this run's frozen teams and this
 * run's own `settings.tracks` (the event's track list as it was at match
 * time) before anything is written — one unknown `teamId` or `trackKey`
 * fails the whole batch rather than applying the entries that do resolve, so
 * a typo in entry 6 of 6 can never leave entries 1-5 written and 6 silently
 * dropped.
 *
 * Mirrors `handleSetTable`'s lock/read/write/audit shape.
 */
export async function handleSetTeamTracks(
  request: NextRequest,
  runId: string,
  edits: z.infer<typeof setTeamTracksSchema>,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }

    const teamIds = new Set(teams.map((t) => t.id))
    const unknownTeamId = edits.find((e) => !teamIds.has(e.teamId))?.teamId
    if (unknownTeamId) return { status: "unknown_team" as const, id: unknownTeamId }

    const trackKeys = new Set(readSettingsTracks(fresh?.settings).map((t) => t.key))
    const unknownTrackKey = edits.find((e) => !trackKeys.has(e.trackKey))?.trackKey
    if (unknownTrackKey) return { status: "unknown_track" as const, id: unknownTrackKey }

    const nextTrackByTeamId = new Map(edits.map((e) => [e.teamId, e.trackKey]))
    const nextTeams = teams.map((t) =>
      nextTrackByTeamId.has(t.id) ? { ...t, trackKey: nextTrackByTeamId.get(t.id) } : t
    )
    await writeRunResult(tx, runId, { ...(fresh?.result as object), teams: nextTeams })
    return { status: "ok" as const }
  })

  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to edit" },
      { status: 400 }
    )
  }
  if (outcome.status === "unknown_team") {
    return NextResponse.json(
      { success: false, error: `"${outcome.id}" is not a team in this run` },
      { status: 400 }
    )
  }
  if (outcome.status === "unknown_track") {
    return NextResponse.json(
      { success: false, error: `"${outcome.id}" is not a track this run was matched on` },
      { status: 400 }
    )
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { setTeamTracks: edits },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Backfill table numbers for a run that predates them, or that an organiser
 * edited by hand and left with gaps — see `numberMissingTables`. A no-op
 * (every team already numbered) still succeeds, since re-clicking the
 * organiser's "Number tables" button must be safe.
 */
export async function handleNumberTables(
  request: NextRequest,
  runId: string,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }

    const nextTeams = numberMissingTables(teams)
    await writeRunResult(tx, runId, { ...(fresh?.result as object), teams: nextTeams })
    return { status: "ok" as const }
  })

  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to number" },
      { status: 400 }
    )
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { numberTables: true },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Rename every numbered team to "Table <n> · <track label>" — or, with
 * `tableOnly`, just "Table <n>" with no track suffix, for runs where a
 * team's track was assigned wrong and the label would mislead a judge.
 *
 * On the night a team is called forward by its table number and a judge is
 * sent to one the same way, so the table is the name that carries. Renaming is
 * safe mid-judging because a score is keyed on the team's id, never its name.
 *
 * Mirrors `handleNumberTables`'s lock/read/write/audit shape. The event lookup
 * happens outside the lock, like `handleMove`'s participant lookup — it only
 * supplies track labels, and a cohort with no event row (or one predating the
 * tenancy tables) is a legitimate case that simply yields "Table <n>".
 */
export async function handleRenameTeamsByTable(
  request: NextRequest,
  runId: string,
  cohort: string,
  tableOnly: boolean,
  user: ApiUser
): Promise<NextResponse> {
  const event = await getEventByCohort(cohort)
  const tracks = event?.tracks ?? []

  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    const teams = extractFrozenTeams(fresh?.result)
    if (!teams) return { status: "no_teams" as const }

    const renaming = renameTeamsByTable(teams, tracks, { tableOnly })
    await writeRunResult(tx, runId, { ...(fresh?.result as object), teams: renaming.teams })
    // A submission carries its team's name denormalised (the judging CSV and
    // the Submissions tab read it) — keep it in step with the rename.
    for (const team of renaming.teams) {
      await tx.impactLabSubmission.updateMany({
        where: { runId, teamId: team.id, NOT: { teamName: team.name } },
        data: { teamName: team.name },
      })
    }
    return { status: "ok" as const, renamed: renaming.renamed }
  })

  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to rename" },
      { status: 400 }
    )
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { renameTeamsByTable: { renamed: outcome.renamed, tableOnly } },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * "Finalize teams": set (or clear) `result.rosterLocked`. Once locked, the
 * member self-service roster (add/drop) refuses with 423 — see the `rosterLocked`
 * gate in `POST/DELETE /api/impact-lab/team/roster`. Mirrors `handleMove`'s
 * lock/read/write/audit shape — both edit the same run row under the same lock.
 */
export async function handleLockRoster(
  request: NextRequest,
  runId: string,
  lockRoster: boolean,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    if (!fresh) return { status: "not_found" as const }

    await writeRunResult(tx, runId, { ...(fresh.result as object), rosterLocked: lockRoster })
    return { status: "ok" as const }
  })

  if (outcome.status === "not_found") {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { lockRoster },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Replace the run's published judge panel. The array is the whole list — the
 * admin form edits a local draft and saves it in one write, so there is no
 * per-judge add/remove endpoint to keep consistent with it, and an empty array
 * is a deliberate "clear the panel" rather than a no-op.
 *
 * Mirrors `handleLockRoster`'s lock/read/write/audit shape. Unlike `handleMove`
 * it does not require frozen teams: judges are event metadata, and an organiser
 * may well enter the panel before the final run's roster is settled.
 */
export async function handleSetJudges(
  request: NextRequest,
  runId: string,
  judges: Judge[],
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    if (!fresh) return { status: "not_found" as const }

    await writeRunResult(tx, runId, { ...(fresh.result as object), judges })
    return { status: "ok" as const }
  })

  if (outcome.status === "not_found") {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
  }

  // Names only in the audit trail: the bios are long, already public, and
  // logging them in full would bury every other change on the run.
  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { judges: judges.map((judge) => judge.name) },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Switch a run between the two judge sign-in modes: "open" (a judge types
 * their name) and "roster" (a judge picks themselves off the published panel).
 *
 * Mirrors `handleLockRoster`'s lock/read/write/audit shape — same run row,
 * same lock, and like the roster lock it is a single stored flag rather than a
 * schema column, because it landed with judging starting the same evening.
 */
export async function handleSetJudgeSignIn(
  request: NextRequest,
  runId: string,
  judgeSignIn: JudgeSignInMode,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    if (!fresh) return { status: "not_found" as const }

    await writeRunResult(tx, runId, { ...(fresh.result as object), judgeSignIn })
    return { status: "ok" as const }
  })

  if (outcome.status === "not_found") {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { judgeSignIn },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * "Put on stage" / "Clear": set (or clear) `result.onStage`, the one team the
 * desk says is presenting right now. The judges' screens pin and glow that
 * team, and the team's own dashboard shows a banner — see `extractOnStage`.
 *
 * Mirrors `handleSetTable`'s lock/read/write/audit shape for the set case: the
 * team must exist in this run's frozen result, so a stale admin tab cannot put
 * a team from a previous run on stage. Clearing skips that check entirely and
 * mirrors `handleLockRoster` instead — "nobody is on stage" has to succeed even
 * on a run whose teams JSON is malformed, because that is exactly the state an
 * organiser would be trying to get out of.
 *
 * `since` is stamped server-side. A client clock at a hackathon is whatever the
 * laptop last synced to, and this value is compared against nothing but itself.
 */
export async function handleSetOnStage(
  request: NextRequest,
  runId: string,
  teamId: string | null,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await readLockedRun(tx, runId)
    if (!fresh) return { status: "not_found" as const }

    if (teamId === null) {
      await writeRunResult(tx, runId, { ...(fresh.result as object), onStage: null })
      return { status: "ok" as const }
    }

    const teams = extractFrozenTeams(fresh.result)
    if (!teams) return { status: "no_teams" as const }
    if (!teams.some((team) => team.id === teamId)) return { status: "unknown_team" as const }

    const onStage: OnStage = { teamId, since: new Date().toISOString() }
    await writeRunResult(tx, runId, { ...(fresh.result as object), onStage })
    return { status: "ok" as const }
  })

  if (outcome.status === "not_found") {
    return NextResponse.json({ success: false, error: "Not found" }, { status: 404 })
  }
  if (outcome.status === "no_teams") {
    return NextResponse.json(
      { success: false, error: "This run has no frozen teams to put on stage" },
      { status: 400 }
    )
  }
  if (outcome.status === "unknown_team") {
    return NextResponse.json(
      { success: false, error: "That team does not belong to this run" },
      { status: 400 }
    )
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { onStage: { teamId } },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Close (or reopen) judging independent of publish: set or clear
 * `judgingClosedAt`, the column the judging POST route already refuses new
 * writes against once it is non-null (see judge-events/route.ts).
 *
 * Publish sets this same column as its last step, so closing here ahead of
 * publish is a strict subset of what publish already does — it just lets an
 * organiser freeze scores (to correct a track, review a scorecard, and so
 * on) without also triggering publish's winner snapshot, announced-winners
 * freeze, and results emails, none of which the organiser is ready for yet.
 * `handleSetTeamTracks` does not require judging to be closed — a wrong
 * `trackKey` can be corrected either side of this toggle — but closing first
 * is the safer order: nobody scores a team under one track while another
 * admin tab is mid-correcting it.
 *
 * Reopening (`closeJudging: false`) is refused once `resultsPublishedAt` is
 * set: that snapshot is the immutable record participants were already
 * emailed, and reopening scoring behind it is exactly the situation the
 * schema comment on `judgingClosedAt` says the column exists to prevent.
 * Closing (`true`) is always safe, including on an already-closed run.
 */
export async function handleCloseJudging(
  request: NextRequest,
  runId: string,
  closeJudging: boolean,
  resultsPublishedAt: Date | null,
  user: ApiUser
): Promise<NextResponse> {
  if (!closeJudging && resultsPublishedAt !== null) {
    return NextResponse.json(
      {
        success: false,
        error: "Results are already published for this run; judging cannot be reopened.",
      },
      { status: 409 }
    )
  }

  await prisma.impactLabMatchRun.update({
    where: { id: runId },
    data: { judgingClosedAt: closeJudging ? new Date() : null },
  })

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { closeJudging },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * Set (or clear) the organiser's own door count for this run's cohort — the
 * field the export panel's "Checked in at the door (Luma)" input writes,
 * and the value every export falls back to when its own `checkedIn=` query
 * parameter is not given (see `results/export/route.ts`'s `checkedInRecorded`
 * resolution). Rejected past the cohort's own registered participant count
 * for the same reason the query-param override is: it ends up on the cover
 * of a document built to be read by Anthropic, and a fat-fingered figure
 * larger than the guest list must never land there unchallenged. A plain
 * column, not part of the run's frozen `result` JSON, so no run lock is
 * needed — mirrors `handleCloseJudging`'s direct-update shape.
 */
export async function handleSetCheckedIn(
  request: NextRequest,
  runId: string,
  cohort: string,
  checkedInRecorded: number | null,
  user: ApiUser
): Promise<NextResponse> {
  if (checkedInRecorded !== null) {
    const registered = await prisma.impactLabParticipant.count({ where: { cohort } })
    if (checkedInRecorded > registered) {
      return NextResponse.json(
        {
          success: false,
          error: `checkedInRecorded (${checkedInRecorded}) cannot exceed the ${registered} registered participant(s).`,
        },
        { status: 400 }
      )
    }
  }

  await prisma.impactLabMatchRun.update({
    where: { id: runId },
    data: { checkedInRecorded },
  })

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { checkedInRecorded },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: updated })
}

/**
 * teamId to commendation text. Each text is trimmed and kept to one line of
 * at most `COMMENDATION_MAX` characters; an empty string deletes that
 * team's entry. Capped at 50 teams per request.
 */
export const commendationsSchema = z.record(z.string().min(1).max(40), z.string().max(COMMENDATION_MAX * 2)).refine(
  (map) => Object.keys(map).length > 0 && Object.keys(map).length <= 50,
  { message: "Send between 1 and 50 teams." }
)

/**
 * Write the judges' commendations onto the published results snapshot —
 * the map `ResultsSnapshot.commendations` that the exports and the member
 * dashboard read. Allowed after publish, since it changes no placing; it
 * has nowhere to live before publish, so an unpublished run is a 409.
 * Every teamId must be in the snapshot's ranking (`mergeCommendations`),
 * which is exactly the set of teams a commendation can be shown against.
 * Written under the run lock so it cannot interleave with a correction's
 * snapshot rewrite (which carries commendations over, see
 * `carryCommendations`).
 */
export async function handleSetCommendations(
  request: NextRequest,
  runId: string,
  patchMap: Record<string, string>,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: { resultsPublishedAt: true, resultsSnapshot: true },
    })
    const current: unknown = fresh?.resultsSnapshot
    if (!fresh?.resultsPublishedAt || !isResultsSnapshot(current)) {
      return { status: "not_published" as const }
    }
    const merged = mergeCommendations(current, patchMap)
    if (!merged.ok) return { status: "invalid" as const, error: merged.error }
    // Omit the key entirely when nothing is left, so an emptied snapshot
    // matches one that never had a commendation.
    const nextSnapshot: Record<string, unknown> = { ...current, commendations: merged.commendations }
    if (Object.keys(merged.commendations).length === 0) delete nextSnapshot.commendations
    await tx.impactLabMatchRun.update({
      where: { id: runId },
      data: { resultsSnapshot: JSON.parse(JSON.stringify(nextSnapshot)) },
    })
    return { status: "ok" as const, commendations: merged.commendations }
  })

  if (outcome.status === "not_published") {
    return NextResponse.json(
      { success: false, error: "Results are not published yet; a commendation is written onto the published results." },
      { status: 409 }
    )
  }
  if (outcome.status === "invalid") {
    return NextResponse.json({ success: false, error: outcome.error }, { status: 400 })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { commendations: patchMap },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: { ...updated, commendations: outcome.commendations } })
}

/**
 * teamId to whether that team's full submission — description, community
 * review, links — should appear on the public Projects tab. Capped at 50
 * teams per request, same as `commendationsSchema`.
 */
export const showcaseSchema = z.record(z.string().min(1).max(40), z.boolean()).refine(
  (map) => Object.keys(map).length > 0 && Object.keys(map).length <= 50,
  { message: "Send between 1 and 50 teams." }
)

/**
 * Write the organiser's record of showcase consent onto the published
 * results snapshot — the map `ResultsSnapshot.showcase` that
 * `buildEventProjects` (event-projects.ts) reads to decide whether a team's
 * description, community review and links appear on the public Projects
 * tab. A team's pitch, name, track, honour and members show either way —
 * this only gates the rest, and only after the team has actually said
 * "feature me" some other way (the desk is recording that consent here, not
 * granting a new one). Every entry this route writes carries `by:
 * "organiser"` (`applyShowcasePatch`'s third argument) — the team's own
 * `POST /api/impact-lab/showcase` is the only door that writes `by: "team"`,
 * and either side may always flip what the other set.
 *
 * Mostly mirrors `handleSetCommendations`: allowed after publish only (a
 * showcase flag has nowhere to live before then, hence the same 409), and
 * the write happens under the run lock so it cannot interleave with a
 * correction's snapshot rewrite (which carries the flags over — see
 * `carryShowcase`) or with the team's own write to the same map. It diverges
 * on one point: `applyShowcasePatch` accepts any teamId this run names,
 * ranked or unranked (`commendationsSchema`'s `mergeCommendations` stays
 * ranking-only) — see that function's own comment for why.
 */
export async function handleSetShowcase(
  request: NextRequest,
  runId: string,
  patchMap: Record<string, boolean>,
  user: ApiUser
): Promise<NextResponse> {
  const outcome = await withRunLock(runId, async (tx) => {
    const fresh = await tx.impactLabMatchRun.findUnique({
      where: { id: runId },
      select: { resultsPublishedAt: true, resultsSnapshot: true },
    })
    const current: unknown = fresh?.resultsSnapshot
    if (!fresh?.resultsPublishedAt || !isResultsSnapshot(current)) {
      return { status: "not_published" as const }
    }
    const merged = applyShowcasePatch(current, patchMap, "organiser")
    if (!merged.ok) return { status: "invalid" as const, error: merged.error }
    // Omit the key entirely when nothing is left, so an emptied snapshot
    // matches one that never had a showcased team.
    const nextSnapshot: Record<string, unknown> = { ...current, showcase: merged.showcase }
    if (Object.keys(merged.showcase).length === 0) delete nextSnapshot.showcase
    await tx.impactLabMatchRun.update({
      where: { id: runId },
      data: { resultsSnapshot: JSON.parse(JSON.stringify(nextSnapshot)) },
    })
    return { status: "ok" as const, showcase: merged.showcase }
  })

  if (outcome.status === "not_published") {
    return NextResponse.json(
      {
        success: false,
        error: "Results are not published yet; showcase consent is written onto the published results.",
      },
      { status: 409 }
    )
  }
  if (outcome.status === "invalid") {
    return NextResponse.json({ success: false, error: outcome.error }, { status: 400 })
  }

  await logAudit({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    action: "UPDATE",
    entity: "ImpactLabMatchRun",
    entityId: runId,
    changes: { showcase: patchMap },
    ...getRequestMetadata(request),
  })

  const updated = await prisma.impactLabMatchRun.findUnique({ where: { id: runId }, select: RUN_SELECT })
  return NextResponse.json({ success: true, data: { ...updated, showcase: outcome.showcase } })
}
