/**
 * Publish readiness: every check that must pass before Impact Lab results are
 * frozen and emailed, in one pure function.
 *
 * Why it exists: the Health Lab (28 Nov 2026) reached the publish screen with
 * four pairs of teams sharing a name, no winners picked, two teams ranked on a
 * single judge, two exact score ties broken by string order, and a screen
 * that said 93 recipients when the run had 77. The publish route caught none
 * of it. Each was found by a human reading the screen. This module is what
 * reads the screen now, and the publish route refuses while anything here
 * blocks.
 *
 * Levels:
 * - `block`: publish is refused. Some blocks can be acknowledged (`ack`
 *   names the flag) because the organiser may legitimately decide to go
 *   ahead (no winners announced at a heat; a team only one judge reached);
 *   the acknowledgement is an explicit field on the request, never a retry.
 *   Blocks with no `ack` must be fixed in the data.
 * - `warn`: reported, never refused.
 *
 * It also returns what the cards will say (`cards`) so the share cards and
 * certificates can be read before they exist, and the recipient participant
 * ids so the screen and the server count recipients the same way.
 *
 * Pure: no Prisma, no Next. The route supplies the data; tests assert it.
 */

import { cardHeadline, cardHonours, isChampion, placementTitle } from "./result-card"
import { buildSnapshot, placementFor, type ResultsInput, type ResultsSnapshot } from "./results"
import { findDuplicateTeamNames } from "../teams/team-names"

/** Fewer judges than this and a team's average rests on too few opinions to rank silently. */
export const DEFAULT_MIN_JUDGES = 2

/** The track label a team falls back to when nothing resolved one. Mirrors results.ts. */
const UNKNOWN_TRACK = "Unassigned"

export type ReadinessAck = "confirmNoWinners" | "acknowledgeUnderJudged" | "acknowledgeTies"

export type ReadinessCode =
  | "DUPLICATE_TEAM_NAMES"
  | "UNSCORED_TEAMS"
  | "NO_WINNERS"
  | "UNDER_JUDGED"
  | "TIES"
  | "CARD_MISSING_PROJECT_NAME"
  | "CARD_UNKNOWN_TRACK"
  | "DUPLICATE_PROJECT_NAMES"
  | "DUPLICATE_CARD_HEADLINES"
  | "NO_RECIPIENTS"

export interface ReadinessIssue {
  code: ReadinessCode
  level: "block" | "warn"
  message: string
  teamIds: string[]
  /** The request flag that lets this block through, if any. */
  ack?: ReadinessAck
  /** True when `ack` is set and the request carried it. */
  acknowledged: boolean
}

/** One card a team's members will receive, as text. */
export interface CardPreview {
  teamId: string
  teamName: string
  projectName: string
  track: string
  /** "Winner" | "Runner-up" | "Third place" | "Built" | "Participant" */
  title: string
  overallRank: number | null
  judgeCount: number | null
  /** Every headline this team's cards will print (one per honour). */
  headlines: string[]
}

export interface ReadinessTeam {
  id: string
  name: string
  memberIds: readonly string[]
}

export interface ReadinessInput {
  /** The run's frozen teams, as `extractFrozenTeams` returns them. */
  teams: readonly ReadinessTeam[]
  submittedTeamIds: ReadonlySet<string>
  scoredTeamIds: ReadonlySet<string>
  /** Exactly what the publish route would hand `buildSnapshot`. */
  results: ResultsInput
  /** True when the event defines tracks, so "Unassigned" on a card is a fault. */
  eventHasTracks: boolean
  eventName: string
  allowUnscored: boolean
  minJudges?: number
  acks?: Partial<Record<ReadinessAck, boolean>>
}

export interface ReadinessReport {
  /** False while any block is unacknowledged. */
  ready: boolean
  issues: ReadinessIssue[]
  /** Participant ids that will be queued for the results email. */
  recipientParticipantIds: string[]
  cards: CardPreview[]
  snapshot: ResultsSnapshot
}

export function checkPublishReadiness(input: ReadinessInput): ReadinessReport {
  const acks = input.acks ?? {}
  const minJudges = input.minJudges ?? DEFAULT_MIN_JUDGES
  const issues: ReadinessIssue[] = []
  const nameById = new Map(input.teams.map((t) => [t.id, t.name]))
  const label = (id: string): string => {
    const project = input.results.teams.get(id)?.projectName
    const name = nameById.get(id)
    if (project && name) return `${project} (${name})`
    return project ?? name ?? id
  }

  const push = (issue: Omit<ReadinessIssue, "acknowledged">) => {
    issues.push({ ...issue, acknowledged: issue.ack !== undefined && acks[issue.ack] === true })
  }

  // 1. Team names. Every human-facing list prints the name; two teams with
  // one name cannot be told apart. No acknowledgement: rename them.
  for (const dup of findDuplicateTeamNames(input.teams)) {
    push({
      code: "DUPLICATE_TEAM_NAMES",
      level: "block",
      message: `${dup.teamIds.length} teams share the name "${dup.name}" (${dup.teamIds.join(", ")}). Rename all but one before publishing.`,
      teamIds: dup.teamIds,
    })
  }

  // 2. Submitted but never scored. Same rule the route already enforced;
  // reported here so the screen shows it in the same list.
  const unscored = [...input.submittedTeamIds].filter((id) => !input.scoredTeamIds.has(id))
  if (unscored.length > 0 && !input.allowUnscored) {
    push({
      code: "UNSCORED_TEAMS",
      level: "block",
      message: `Submitted with no score: ${unscored.map(label).join(", ")}. Score them, or publish them as unranked participants.`,
      teamIds: unscored,
    })
  }

  // 3. Winners. Publishing with none picked froze the Health Lab one click
  // from going out with no winners in it. Possible on purpose (a heat with
  // no announcement), so it can be acknowledged; never by default.
  const mode = input.results.announcementMode ?? "podium"
  const announcedCount =
    input.results.announcedTeamIds.length +
    (mode === "champion" ? (input.results.announcedTrackWinnerIds ?? []).length : 0)
  if (announcedCount === 0) {
    push({
      code: "NO_WINNERS",
      level: "block",
      message: "No winners are selected. Pick the winners the panel announced, or confirm that none were announced.",
      teamIds: [],
      ack: "confirmNoWinners",
    })
  }

  const snapshot = buildSnapshot(input.results)
  const standingById = new Map(input.results.standings.map((s) => [s.teamId, s]))
  const rankedIds = snapshot.ranking.map((r) => r.teamId)

  // 4. Judge coverage. A team one judge saw is ranked on one opinion while
  // its neighbours were averaged over three.
  const underJudged = rankedIds.filter((id) => {
    const count = standingById.get(id)?.judgeCount ?? 0
    return count < minJudges
  })
  if (underJudged.length > 0) {
    push({
      code: "UNDER_JUDGED",
      level: "block",
      message: `Ranked on fewer than ${minJudges} judges: ${underJudged
        .map((id) => `${label(id)}: ${standingById.get(id)?.judgeCount ?? 0}`)
        .join(", ")}. Get another score in, or acknowledge it.`,
      teamIds: underJudged,
      ack: "acknowledgeUnderJudged",
    })
  }

  // 5. Ties. Ranking breaks an exact tie by team id so it is stable, which is
  // arithmetic, not a decision. A tie that decides a printed placing (top 3
  // overall, or top 3 inside a track) blocks until acknowledged; any other
  // tie is a warning.
  const placementOf = (id: string) => placementFor(snapshot, id)
  const byAverage = new Map<number, string[]>()
  for (const row of snapshot.ranking) {
    if (row.basis === "announced") continue
    const list = byAverage.get(row.average)
    if (list) list.push(row.teamId)
    else byAverage.set(row.average, [row.teamId])
  }
  for (const [average, ids] of byAverage) {
    if (ids.length < 2) continue
    const decidesPlacing = ids.some((id) => {
      const p = placementOf(id)
      return p?.kind === "ranked" && ((p.overallRank !== null && p.overallRank <= 3) || (p.position !== null && p.position <= 3))
    })
    push({
      code: "TIES",
      level: decidesPlacing ? "block" : "warn",
      message: `Tied on ${average}: ${ids.map(label).join(", ")}. Order was set by team id, not by the panel.${
        decidesPlacing ? " This tie decides a printed placing." : ""
      }`,
      teamIds: ids,
      ...(decidesPlacing ? { ack: "acknowledgeTies" as const } : {}),
    })
  }

  // 6. What the cards and certificates will print.
  const cards: CardPreview[] = []
  const cardTeamIds = [...rankedIds, ...(snapshot.unranked ?? []).map((u) => u.teamId)]
  for (const teamId of cardTeamIds) {
    const placement = placementOf(teamId)
    const row = snapshot.ranking.find((r) => r.teamId === teamId)
    const unranked = (snapshot.unranked ?? []).find((u) => u.teamId === teamId)
    const projectName = row?.projectName ?? unranked?.projectName ?? teamId
    const track = row?.track ?? unranked?.track ?? UNKNOWN_TRACK
    const title = placement?.kind === "ranked" ? placementTitle(placement) : "Participant"
    const copy = {
      eventName: input.eventName,
      projectName,
      track,
      title: placement?.kind === "ranked" ? title : "Built",
      champion: isChampion(snapshot, teamId),
      overallRank: placement?.kind === "ranked" ? placement.overallRank : null,
    }
    cards.push({
      teamId,
      teamName: nameById.get(teamId) ?? teamId,
      projectName,
      track,
      title,
      overallRank: copy.overallRank,
      judgeCount: standingById.get(teamId)?.judgeCount ?? null,
      headlines: cardHonours(copy).map((h) => cardHeadline(copy, h)),
    })
  }

  const missingName = cards.filter((c) => c.projectName.trim() === "" || c.projectName === c.teamId)
  if (missingName.length > 0) {
    push({
      code: "CARD_MISSING_PROJECT_NAME",
      level: "block",
      message: `These cards would print a team id instead of a project name: ${missingName
        .map((c) => c.teamId)
        .join(", ")}. Each needs a submission with a project name.`,
      teamIds: missingName.map((c) => c.teamId),
    })
  }

  if (input.eventHasTracks) {
    const noTrack = cards.filter((c) => c.track === UNKNOWN_TRACK || c.track.trim() === "")
    if (noTrack.length > 0) {
      push({
        code: "CARD_UNKNOWN_TRACK",
        level: "block",
        message: `These cards would print "${UNKNOWN_TRACK}" as the track: ${noTrack
          .map((c) => label(c.teamId))
          .join(", ")}. Give each team a track.`,
        teamIds: noTrack.map((c) => c.teamId),
      })
    }
  }

  const byProject = new Map<string, string[]>()
  for (const c of cards) {
    const key = c.projectName.trim().toLowerCase()
    byProject.set(key, [...(byProject.get(key) ?? []), c.teamId])
  }
  for (const [, ids] of byProject) {
    if (ids.length < 2) continue
    push({
      code: "DUPLICATE_PROJECT_NAMES",
      level: "block",
      message: `${ids.length} teams submitted the same project name "${cards.find((c) => c.teamId === ids[0])?.projectName}" (${ids.join(", ")}). Their cards and the public ranking would be indistinguishable.`,
      teamIds: ids,
    })
  }

  // A headline is the line people screenshot and share. Two identical ones
  // on different teams' cards mean one of them is wrong.
  const byHeadline = new Map<string, string[]>()
  for (const c of cards) {
    for (const h of c.headlines) byHeadline.set(h, [...(byHeadline.get(h) ?? []), c.teamId])
  }
  for (const [headline, ids] of byHeadline) {
    const distinct = [...new Set(ids)]
    if (distinct.length < 2) continue
    push({
      code: "DUPLICATE_CARD_HEADLINES",
      level: "block",
      message: `"${headline}" would print on ${distinct.length} teams' cards (${distinct.join(", ")}).`,
      teamIds: distinct,
    })
  }

  // 7. Recipients: members of a team that submitted and holds a rank. Same
  // rule the route queues by; the screen shows this number, never a typed one.
  const unrankedSet = new Set((snapshot.unranked ?? []).map((u) => u.teamId))
  const recipients = new Set<string>()
  for (const team of input.teams) {
    if (!input.submittedTeamIds.has(team.id) || unrankedSet.has(team.id)) continue
    for (const id of team.memberIds) recipients.add(id)
  }
  if (recipients.size === 0) {
    push({
      code: "NO_RECIPIENTS",
      level: "warn",
      message: "Nobody would be queued for the results email.",
      teamIds: [],
    })
  }

  return {
    ready: issues.every((i) => i.level !== "block" || i.acknowledged),
    issues,
    recipientParticipantIds: [...recipients].sort(),
    cards,
    snapshot,
  }
}
