/**
 * Public event report - data assembly.
 *
 * A redacted sibling of the organiser results record (`export-data.ts` /
 * `export-pdf.ts`): the same honesty rules for who won and how, none of the
 * organiser's private facts. `PublicReportInput` is the explicit allowlist -
 * every field on it is safe to publish, and nothing outside it reaches the
 * PDF. `buildPublicReportInput` is pure (no Prisma, no Next) so the allowlist
 * can be asserted by a script; `loadPublicReport` is the one place that reads
 * the database, mirroring the same reads `/api/admin/impact-lab/results/export`
 * uses so this report's placings can never disagree with the organiser
 * record's.
 *
 * NEVER on this type, by design: emails, institutions, roles, scores,
 * averages, ranges, judge names, judge notes, judge counts, score ranks,
 * table numbers, attendance or check-in counts, `worksVsMocked`,
 * `claudeUsage`, `problemTackled`, participant ids. A team's internal name
 * ("Table 12 · Kazi") is deliberately never carried through either - it
 * encodes the table number the same rule already forbids.
 *
 * A further, per-team gate on top of the allowlist: a project's description,
 * community review and links are the TEAM's own write-up, not the
 * organisers', and print only once that team's organiser has recorded
 * showcase consent (see `showcaseConsent`). Name, track, honour, members and
 * the one-line pitch print for every submitted team regardless - none of
 * those is the team's write-up.
 */

import { prisma } from "@/lib/prisma"
import { SITE_CONFIG, SOCIAL_LINKS } from "@/lib/constants"
import { validCohort } from "./event-lifecycle"
import { getEventByCohort } from "./event-store"
import { extractFrozenTeams } from "./member"
import type { ScoreSheet } from "./judging"
import { resolveRubric } from "./rubric-store"
import {
  buildResultsExport,
  cleanProse,
  markdownToPlainText,
  parseResultsSnapshot,
  type ExportSource,
  type ExportTeam,
  type ResultsExport,
} from "./export-data"
import { publishableReview, REVIEW_SIGNATURE } from "./reviews"
import { shortName } from "./result-card"
import type { Track } from "./tracks"

// ─── The allowlist ─────────────────────────────────────────────────────────

export interface PublicReportEvent {
  name: string
  dates: string
  location: string
  host: string
  formatNote: string
  groundRules: string | null
}

export interface PublicReportTrack {
  label: string
  description: string
}

export interface PublicReportHighlight {
  /** "Champion", "Second overall", "Third overall", or "<Track> winner". */
  placingLine: string
  projectName: string
  pitch: string
  commendation: string | null
}

export interface PublicReportLink {
  label: string
  url: string
}

export interface PublicReportReview {
  text: string
  byline: string
  provenance: string
}

export interface PublicReportProject {
  displayName: string
  track: string
  /** "Champion", "Second overall", "Third overall", "<Track> winner", or null. */
  honour: string | null
  members: string[]
  pitch: string
  description: string
  review: PublicReportReview | null
  links: PublicReportLink[]
}

export interface PublicReportInput {
  event: PublicReportEvent
  tracks: PublicReportTrack[]
  winners: {
    podium: PublicReportHighlight[]
    trackWinners: PublicReportHighlight[]
  }
  /** Ordered: podium, then remaining track winners, then alphabetical. */
  projects: PublicReportProject[]
  closing: {
    siteUrl: string
    lumaUrl: string | null
  }
}

/** The provenance line as a public reader reads it - no "your submission". */
export const PUBLIC_REVIEW_PROVENANCE =
  "Written by the Claude Community Kenya team after reading the submission."

// ─── Pure assembly ───────────────────────────────────────────────────────────

/** The event facts `buildPublicReportInput` needs, resolved by its caller. */
export interface PublicReportEventInput {
  name: string
  dates: string
  location: string
  organisationName: string
  formatNote: string
  groundRules: string | null
  tracks: readonly Pick<Track, "label" | "description">[]
}

/**
 * The single honour a project entry may print, in priority order: champion;
 * the team's own track win; second or third overall - the same priority
 * `result-card.ts`'s `cardHonours` already uses for a team that qualifies
 * for more than one (a track winner who is also third overall is `"<Track>
 * winner"` here, not `"Third overall"`; the public card gives such a team
 * both cards separately, this report has one label per entry).
 *
 * Second/third overall is printed off `finalRank` alone, not gated on
 * `finalRankBasis === "announced"`: in `"champion"` mode only the champion
 * itself carries that basis (`announcedTeamIds` holds just the one id, see
 * `ResultsInput`), so ranks 2 and 3 are score order there - the same
 * "the overall position is an announced fact" reasoning `result-card.ts`'s
 * `overallRunnersUp` already applies. `"tracks"` mode has no overall placing
 * at all (every team's `finalRank` there is pure score order within nothing
 * - see `buildRanking`), so this is skipped entirely in that mode.
 */
function honourFor(team: ExportTeam, announcementMode: ResultsExport["announcementMode"]): string | null {
  if (team.isChampion) return "Champion"
  if (team.isTrackWinner) return `${team.track} winner`
  if (announcementMode !== "tracks") {
    if (team.finalRank === 2) return "Second overall"
    if (team.finalRank === 3) return "Third overall"
  }
  return null
}

/** "Champion" / "Second overall" / "Third overall" / "#N overall" for a podium rank. */
function placingLineForRank(rank: number): string {
  if (rank === 1) return "Champion"
  if (rank === 2) return "Second overall"
  if (rank === 3) return "Third overall"
  return `#${rank} overall`
}

/** One highlight row: the team's own pitch and, when written, the organiser's commendation. */
function highlightForTeam(team: ExportTeam, placingLine: string): PublicReportHighlight {
  return {
    placingLine,
    projectName: team.projectDisplayName,
    pitch: team.submission ? markdownToPlainText(team.submission.pitch) : "",
    commendation: team.commendation ? markdownToPlainText(team.commendation) : null,
  }
}

/** Same as `highlightForTeam`, for a track winner named only by team name (`ExportTrackWinner`). */
function highlightForTeamName(
  teamName: string,
  projectName: string,
  placingLine: string,
  teamByName: ReadonlyMap<string, ExportTeam>
): PublicReportHighlight {
  const team = teamByName.get(teamName)
  return {
    placingLine,
    projectName,
    pitch: team?.submission ? markdownToPlainText(team.submission.pitch) : "",
    commendation: team?.commendation ? markdownToPlainText(team.commendation) : null,
  }
}

/**
 * Read a team's showcase consent defensively off the run's raw snapshot
 * value, before it is narrowed to `ResultsSnapshot` (which does not yet type
 * this field - another branch is adding it). `showcase` is `Record<teamId,
 * true>`, a sibling of `commendations`; anything else (missing, malformed,
 * not `true`) reads as no consent, never as consent by default.
 */
function showcaseConsent(rawSnapshot: unknown): ReadonlySet<string> {
  const showcase = (rawSnapshot as { showcase?: Record<string, unknown> } | null)?.showcase
  if (typeof showcase !== "object" || showcase === null) return new Set()
  return new Set(Object.entries(showcase).filter(([, v]) => v === true).map(([teamId]) => teamId))
}

/**
 * One project entry. Every team gets its name, track, honour, members and
 * one-line pitch - none of that is the team's own write-up. `description`,
 * the community review and every link are the team's write-up, and print
 * only for a team whose organiser has recorded showcase consent (`consent`);
 * without it those three stay empty, never partially redacted.
 */
function projectEntryFor(
  team: ExportTeam,
  announcementMode: ResultsExport["announcementMode"],
  consent: ReadonlySet<string>
): PublicReportProject {
  const submission = team.submission
  if (!submission) {
    // Callers only ever pass a submitted team through (see `buildPublicReportInput`
    // below); this branch exists so the function's type stays honest.
    throw new Error(`projectEntryFor called on a team with no submission: ${team.teamId}`)
  }

  const consented = consent.has(team.teamId)

  const linkPairs: [string, string | null][] = [
    ["Repository", submission.repoUrl],
    ["Demo", submission.demoUrl],
    ["Video", submission.videoUrl],
  ]
  const links: PublicReportLink[] = consented
    ? linkPairs.filter((pair): pair is [string, string] => Boolean(pair[1])).map(([label, url]) => ({ label, url }))
    : []

  return {
    displayName: team.projectDisplayName,
    track: team.track,
    honour: honourFor(team, announcementMode),
    members: team.members.map((m) => shortName(m.fullName)).filter((n) => n !== ""),
    pitch: markdownToPlainText(submission.pitch),
    description: consented ? markdownToPlainText(cleanProse(submission.description)) : "",
    review:
      consented && team.communityReview
        ? {
            text: markdownToPlainText(team.communityReview),
            byline: REVIEW_SIGNATURE,
            provenance: PUBLIC_REVIEW_PROVENANCE,
          }
        : null,
    links,
  }
}

/**
 * Build the public report's allowlisted input from an organiser `ResultsExport`
 * (see `export-data.ts`'s `buildResultsExport`) - reusing its honesty rules
 * for who won and how, rather than re-deriving placings here, so this report
 * can never disagree with the organiser record about a result.
 *
 * Pure: no Prisma, no Next. `event` and `closing` carry everything this
 * report needs that `ResultsExport` itself does not hold (branding, ground
 * rules, the site and calendar links). `rawSnapshot` is the run's raw,
 * untyped `resultsSnapshot` JSON value (not the narrowed `ResultsSnapshot` -
 * see `showcaseConsent`), read here only for which teams consented to a
 * showcased write-up.
 */
export function buildPublicReportInput(
  data: ResultsExport,
  event: PublicReportEventInput,
  closing: { siteUrl: string; lumaUrl: string | null },
  rawSnapshot: unknown
): PublicReportInput {
  const consent = showcaseConsent(rawSnapshot)
  const teamByName = new Map(data.teams.map((t) => [t.teamName, t]))

  // "Tracks" mode has no overall podium at all - see `honourFor`'s doc
  // comment - so the podium highlight row is empty there by construction,
  // not by accident.
  const podiumTeams =
    data.announcementMode === "tracks"
      ? []
      : data.teams
          .filter((t) => t.finalRank !== null && t.finalRank <= 3)
          .sort((a, b) => (a.finalRank as number) - (b.finalRank as number))

  const podium = podiumTeams.map((t) => highlightForTeam(t, placingLineForRank(t.finalRank as number)))
  const trackWinnerHighlights = data.trackWinners.map((w) =>
    highlightForTeamName(w.teamName, w.projectName, `${w.track} winner`, teamByName)
  )

  // Ordering: podium first (rank order), then remaining track winners (track
  // order), then everyone else alphabetically by project name. A team with
  // no submission never enters this list at all.
  const seen = new Set<string>()
  const ordered: ExportTeam[] = []
  const take = (team: ExportTeam | undefined): void => {
    if (team && team.submission !== null && !seen.has(team.teamId)) {
      seen.add(team.teamId)
      ordered.push(team)
    }
  }
  for (const t of podiumTeams) take(t)
  for (const w of data.trackWinners) take(teamByName.get(w.teamName))
  const rest = data.teams
    .filter((t) => t.submission !== null && !seen.has(t.teamId))
    .sort((a, b) => a.projectDisplayName.localeCompare(b.projectDisplayName))
  ordered.push(...rest)

  return {
    event: {
      name: event.name,
      dates: event.dates,
      location: event.location,
      host: event.organisationName,
      formatNote: event.formatNote,
      groundRules: event.groundRules,
    },
    tracks: event.tracks.map((t) => ({ label: t.label, description: t.description?.trim() || "" })),
    winners: { podium, trackWinners: trackWinnerHighlights },
    projects: ordered.map((t) => projectEntryFor(t, data.announcementMode, consent)),
    closing,
  }
}

// ─── Database-backed load ────────────────────────────────────────────────────

/**
 * The public report for `cohort`, or null when there is nothing to publish:
 * a malformed cohort slug, no final run with published results, no linked
 * Event row (the source of the ground rules and track descriptions this
 * report prints), or a stored snapshot that fails its shape check.
 *
 * The reads mirror `/api/admin/impact-lab/results/export` (participants,
 * submissions, scores, approved reviews, the event record) so the placings
 * `buildResultsExport` derives here are the same ones the organiser record
 * prints - scores are read for that ranking arithmetic even though no score
 * ever reaches `PublicReportInput`.
 */
export async function loadPublicReport(cohortInput: string): Promise<PublicReportInput | null> {
  const cohort = validCohort(cohortInput)
  if (!cohort) return null

  const [run, event] = await Promise.all([
    prisma.impactLabMatchRun.findFirst({
      where: { cohort, isFinal: true, resultsPublishedAt: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { id: true, result: true, resultsSnapshot: true },
    }),
    getEventByCohort(cohort),
  ])
  if (!run || !event) return null

  const snapshot = parseResultsSnapshot(run.resultsSnapshot)
  if (!snapshot) return null

  const teams = extractFrozenTeams(run.result) ?? []

  const [participants, submissions, scores, reviewRows] = await Promise.all([
    prisma.impactLabParticipant.findMany({
      where: { cohort },
      select: {
        id: true,
        fullName: true,
        email: true,
        primaryRole: true,
        institution: true,
        checkedInAt: true,
      },
      orderBy: { fullName: "asc" },
    }),
    prisma.impactLabSubmission.findMany({
      where: { runId: run.id },
      select: {
        teamId: true,
        projectName: true,
        pitch: true,
        problemTackled: true,
        description: true,
        worksVsMocked: true,
        claudeUsage: true,
        repoUrl: true,
        demoUrl: true,
        videoUrl: true,
        slidesUrl: true,
      },
    }),
    prisma.impactLabScore.findMany({
      where: { runId: run.id },
      select: {
        teamId: true,
        judgeEmail: true,
        judgeName: true,
        scores: true,
        feedback: true,
        writeupOnly: true,
      },
    }),
    prisma.impactLabTeamReview.findMany({
      where: { runId: run.id },
      select: { teamId: true, text: true, approvedAt: true },
    }),
  ])

  const source: ExportSource = {
    cohort,
    publishedAt: null,
    snapshot,
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      memberIds: t.memberIds,
      leaderId: (t as { leaderId?: string | null }).leaderId ?? null,
      track: (t as { track?: string }).track,
      trackKey: (t as { trackKey?: string }).trackKey,
      table: t.table ?? null,
    })),
    participants: participants.map((p) => ({
      id: p.id,
      fullName: p.fullName,
      email: p.email,
      primaryRole: p.primaryRole,
      institution: p.institution,
      checkedIn: p.checkedInAt !== null,
    })),
    submissions,
    scores: scores.map((s) => ({
      teamId: s.teamId,
      judgeEmail: s.judgeEmail,
      judgeName: s.judgeName,
      sheet: (s.scores ?? {}) as ScoreSheet,
      feedback: s.feedback,
      writeupOnly: s.writeupOnly,
    })),
    // Approved reviews only - same gate the organiser export applies before a
    // review ever reaches an `ExportSource`.
    reviews: reviewRows.flatMap((r) => {
      const text = publishableReview(r)
      return text === null ? [] : [{ teamId: r.teamId, text }]
    }),
    tracks: event.tracks,
  }

  const rubric = await resolveRubric(cohort)
  const data = buildResultsExport(source, rubric)

  return buildPublicReportInput(
    data,
    {
      name: event.name,
      dates: event.dates,
      location: event.location,
      organisationName: event.organisationName,
      formatNote: event.formatNote,
      groundRules: event.groundRules,
      tracks: event.tracks,
    },
    { siteUrl: SITE_CONFIG.url, lumaUrl: SOCIAL_LINKS.lumaGlobal ?? null },
    run.resultsSnapshot
  )
}
