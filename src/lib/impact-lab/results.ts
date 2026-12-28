/**
 * Impact Lab results — the published snapshot.
 *
 * Pure and dependency-free (no Prisma, no Next) so the rules that decide what
 * 93 builders are told can be asserted by a script.
 *
 * Two rules carry all the weight:
 *
 * 1. Announced winners hold the placing the panel gave them, whatever the
 *    arithmetic says. The panel watched every demo and deliberated; no
 *    combination of the recorded scores reproduces their decision, and the
 *    announcement is already public. Recomputing it would contradict what
 *    people were told to their faces. What was announced is not always a
 *    podium — see `ResultsInput.announcementMode`: an overall podium (ranks
 *    1-3), one winner per track, or a single champion plus one winner per
 *    track are all real shapes an event can produce, and the snapshot must
 *    say which happened rather than assume the first.
 * 2. Everyone else ranks below them by score. Scores order the list but are
 *    never printed in it — publishing them would place a 76.9 at 4th above a
 *    75.3 at 1st, which is the contradiction this ranking exists to remove.
 *    A team's own numbers live on its own private card.
 */

import { announcedWinners } from "./announced-winners"
import type { EntryQuestion } from "./event-format"
import type { EntryView } from "./short-entry"
import { trackOf, type TeamStanding } from "./judging"
import type { Placement } from "./result-card"
import type { WinnerCards, YourTeamCards } from "./results-cards"
import { REVIEW_SIGNATURE, type TeamJudgeNote } from "./reviews"
import { compareTeamIds } from "./team-names"

/** How a team's placing was arrived at. */
export type ResultBasis = "announced" | "demo" | "submission"

/**
 * Who granted a team's showcase consent, and when — the current shape of a
 * `ResultsSnapshot.showcase` entry. See that field's own doc comment for
 * what the consent gates and who may grant or withdraw it.
 */
export interface ShowcaseEntry {
  by: "team" | "organiser"
  at: string
}

export interface RankedTeam {
  rank: number
  teamId: string
  projectName: string
  track: string
  /** Orders the ranking. Never rendered in the public table. */
  average: number
  basis: ResultBasis
}

export interface AnnouncedWinner {
  rank: number
  teamId: string
  projectName: string
}

export interface ResultsTrackWinner {
  track: string
  teamId: string
  projectName: string
  /**
   * How this track award was arrived at.
   *
   * - `announced` — the panel called this team out by name: as the overall
   *   podium in podium mode (the champion leads its own track), or as this
   *   track's own declared winner in tracks mode. See
   *   `ResultsInput.announcementMode`.
   * - `score` — the top score within that track's table group.
   * - `organiser` — an organiser assigned it, overriding score order. Teams
   *   were matched into a track before building and judged at that track's
   *   tables, so a team that builds outside its track can top the group with
   *   a project that does not belong to it. Correcting that is a judgement
   *   call, not arithmetic, and the artefacts must not claim otherwise —
   *   which is the whole reason this value is distinct from `score`.
   *
   * `buildTrackWinners` only ever emits the first two. `organiser` is written
   * into a published snapshot by hand and must be justified in writing.
   */
  basis: "announced" | "score" | "organiser"
}

/**
 * A team that submitted, took part, and was never scored.
 *
 * Kept apart from `ranking` rather than appended to the bottom of it: a rank
 * implies the panel placed the team, and placing a team nobody watched below
 * every team they did watch is a claim about its work that nobody made. These
 * teams participated, and that is the whole of what the snapshot asserts.
 */
export interface UnrankedTeam {
  teamId: string
  projectName: string
  track: string
}

/** Served only to members of that team. */
export interface TeamCard {
  rank: number
  criterionAverages: Record<string, number>
  /** `null` when no range was recorded — distinct from an earned zero. */
  low: number | null
  /** `null` when no range was recorded — distinct from an earned zero. */
  high: number | null
  basis: "demo" | "submission"
}

/**
 * A team's own card as a member receives it: `TeamCard` with the score rank
 * optional, because champion mode sends none (the only placings there are the
 * champion and the track winners). The criteria, range and basis always ride.
 */
export type MemberTeamCard = Omit<TeamCard, "rank"> & { rank?: number }

export interface ResultsSnapshot {
  publishedAt: string
  /**
   * What kind of announcement produced this snapshot.
   *
   * Optional because snapshots published before this field existed do not
   * carry it. Every reader must default a missing value to `"podium"` — the
   * only shape that existed before `"tracks"` (and later `"champion"`) was
   * added — rather than assume it is present; a stored snapshot is never
   * recomputed, so the old shape is permanent. See `ResultsInput.announcementMode`.
   */
  announcementMode?: "podium" | "tracks" | "champion"
  /**
   * The overall podium in `"podium"` mode, or the single champion (one entry,
   * rank 1) in `"champion"` mode. Always `[]` in `"tracks"` mode — there is no
   * overall placing to hold.
   */
  overall: AnnouncedWinner[]
  trackWinners: ResultsTrackWinner[]
  ranking: RankedTeam[]
  perTeam: Record<string, TeamCard>
  /**
   * Teams published as participants because nobody scored them.
   *
   * Optional because snapshots published before this existed do not carry it.
   * Every reader must default it to `[]` rather than assume it is present — a
   * stored snapshot is never recomputed, so the old shape is permanent.
   */
  unranked?: UnrankedTeam[]
  /**
   * An organiser-written commendation per team, keyed by teamId. Optional
   * because every snapshot published before this field existed does not
   * carry it — a reader must treat a missing map exactly like an empty one,
   * never as a reason to reject the snapshot (see `isResultsSnapshot` and
   * `export-data.ts`'s `parseResultsSnapshot`, neither of which requires this
   * key). Entering a commendation is a separate admin-UI concern; this shape
   * only carries it through to the exports once one exists.
   */
  commendations?: Record<string, string>
  /**
   * Consent to show a team's full submission publicly: teamId to either a
   * `ShowcaseEntry` (who granted it — the team itself, or an organiser after
   * some other "feature me" reply — and when) or the legacy `true`, written
   * before that attribution existed. Either the team or an organiser may
   * grant or withdraw it at any time, including long after the event closed
   * (see `POST /api/impact-lab/showcase`) — this is a publication
   * preference, not part of the frozen record of what happened.
   *
   * Every reader must test presence via `isShowcased`, never read the value
   * directly — `buildEventProjects` (event-projects.ts) and the admin Cards
   * tab both do, and both then need to keep working once some entries are
   * `true` and others are `ShowcaseEntry` objects. Optional for the same
   * reason `commendations` is: every snapshot published before this field
   * existed does not carry it, and a reader must treat a missing map exactly
   * like an empty one, never as a reason to reject the snapshot.
   */
  showcase?: Record<string, true | ShowcaseEntry>
}

export interface ResultsInput {
  publishedAt: string
  /**
   * Whether `announcedTeamIds` names an overall podium, a set of per-track
   * winners, or a single champion (with `announcedTrackWinnerIds` naming the
   * per-track winners announced alongside them). Defaults to `"podium"` — the
   * shape every cohort before this field existed actually used.
   *
   * `"podium"`: `announcedTeamIds` is ranks 1-N of an overall podium (rank 1
   * is the champion).
   * `"tracks"`: `announcedTeamIds` is one declared winner per track, in no
   * particular order relative to each other. There is no overall podium —
   * `buildSnapshot` leaves `overall` empty — and the full ranking stays pure
   * score order; each announced team instead leads its own track in
   * `buildTrackWinners`.
   * `"champion"`: the panel announced one overall champion AND a winner for
   * one or more tracks, in the same room, at the same time — neither reading
   * alone (an overall podium, or per-track winners) can express both without
   * either forcing the other track winners to read "by score" (false) or
   * losing the champion. `announcedTeamIds` holds exactly the champion (one
   * id); `announcedTrackWinnerIds` holds the announced track winners
   * (the champion's own track winner may or may not repeat the champion's id
   * — either way the champion leads its own track). `overall` holds just the
   * champion at rank 1; every id in `announcedTrackWinnerIds` carries
   * `basis: "announced"` in `buildTrackWinners`, same as the champion's own
   * track.
   */
  announcementMode?: "podium" | "tracks" | "champion"
  /**
   * Announced winners. In `"podium"` mode, in announced (podium) order. In
   * `"tracks"` mode, one team per track, order irrelevant. In `"champion"`
   * mode, exactly one team — the champion. Empty is legal in `"podium"` and
   * `"tracks"` mode.
   */
  announcedTeamIds: string[]
  /**
   * The per-track winners announced alongside the champion, in `"champion"`
   * mode only — ignored in `"podium"` and `"tracks"` mode. Order irrelevant.
   * The champion's own track winner does not need to repeat the champion's
   * id here: `buildSnapshot` unions this list with `announcedTeamIds` before
   * handing it to `buildTrackWinners`, and the champion already leads its own
   * track by virtue of ranking first (see `buildTrackWinners`'s first pass).
   */
  announcedTrackWinnerIds?: string[]
  standings: TeamStanding[]
  teams: Map<string, { projectName: string; track: string }>
  /** Teams scored from the written submission rather than a live demo. */
  writeupOnly: Set<string>
  /** Lowest and highest weighted total across that team's judges. */
  range: Map<string, { low: number; high: number }>
  /**
   * Teams that submitted but were never scored, to publish as participants.
   *
   * Optional so every existing caller keeps its behaviour: omitted means the
   * snapshot has no unranked section at all, which is what publishing without
   * `allowUnscored` produces. The caller is responsible for keeping these
   * disjoint from `announcedTeamIds` — a team cannot hold a rank and be
   * unscored in the same snapshot.
   */
  unrankedTeamIds?: string[]
}

const UNKNOWN_TRACK = "Unassigned"

function metaOf(
  input: ResultsInput,
  teamId: string
): { projectName: string; track: string } {
  const meta = input.teams.get(teamId)
  if (meta) return meta
  // A team present in standings but absent from the run JSON should not be able
  // to crash publication; it appears with its id rather than vanishing.
  return { projectName: teamId, track: UNKNOWN_TRACK }
}

/**
 * `"podium"` mode: announced winners first in announced order, then everyone
 * else by average descending. `"champion"` mode ranks identically — a single
 * announced team (the champion) first, then everyone else by score — the two
 * modes differ only in what `buildSnapshot` does with `overall` and
 * `trackWinners` afterwards, never in how this function orders rows.
 * `"tracks"` mode: pure score order throughout — a per-track winner is not an
 * overall placing, so it does not jump the queue here (see
 * `buildTrackWinners` for where it does apply). Ties break by teamId so two
 * loads never reorder themselves.
 */
export function buildRanking(input: ResultsInput): RankedTeam[] {
  const mode = input.announcementMode ?? "podium"
  const announcedFirst = mode === "podium" || mode === "champion"
  const announced = new Set(input.announcedTeamIds)
  const byTeam = new Map(input.standings.map((s) => [s.teamId, s]))

  const rows: RankedTeam[] = []

  if (announcedFirst) {
    for (const teamId of input.announcedTeamIds) {
      const meta = metaOf(input, teamId)
      rows.push({
        rank: rows.length + 1,
        teamId,
        projectName: meta.projectName,
        track: meta.track || trackOf(meta.projectName),
        average: byTeam.get(teamId)?.average ?? 0,
        basis: "announced",
      })
    }
  }

  const rest = input.standings
    .filter((s) => !(announcedFirst && announced.has(s.teamId)))
    .sort((a, b) => b.average - a.average || compareTeamIds(a.teamId, b.teamId))

  for (const s of rest) {
    const meta = metaOf(input, s.teamId)
    rows.push({
      rank: rows.length + 1,
      teamId: s.teamId,
      projectName: meta.projectName,
      track: meta.track || trackOf(meta.projectName),
      average: s.average,
      basis: input.writeupOnly.has(s.teamId) ? "submission" : "demo",
    })
  }

  // Tracks mode: a team the panel declared its track's winner may hold no
  // score at all (nobody judged it) — podium mode still gives such a team a
  // rank via `average ?? 0` above; pure score order does not, since a team
  // with no standing never enters `rest`. Append it here, ranked last, with
  // the same zero-average fallback, so a track's announced winner never
  // vanishes from the ranking just because it was never scored.
  if (mode === "tracks") {
    for (const teamId of input.announcedTeamIds) {
      if (byTeam.has(teamId)) continue
      const meta = metaOf(input, teamId)
      rows.push({
        rank: rows.length + 1,
        teamId,
        projectName: meta.projectName,
        track: meta.track || trackOf(meta.projectName),
        average: 0,
        basis: "demo",
      })
    }
  }

  // Champion mode: the champion itself is already covered by the
  // `announcedFirst` branch above (its `average ?? 0` fallback handles an
  // unscored champion the same way podium mode does). A track winner named
  // only in `announcedTrackWinnerIds` — never scored, so absent from
  // `standings` — would otherwise never enter `rows` at all, and
  // `buildTrackWinners` can only pick a winner from a row that exists here.
  // Same tail-append `"tracks"` mode uses above, scoped to the ids
  // `announcedFirst` did not already place.
  if (mode === "champion") {
    for (const teamId of input.announcedTrackWinnerIds ?? []) {
      if (byTeam.has(teamId) || announced.has(teamId)) continue
      const meta = metaOf(input, teamId)
      rows.push({
        rank: rows.length + 1,
        teamId,
        projectName: meta.projectName,
        track: meta.track || trackOf(meta.projectName),
        average: 0,
        basis: "demo",
      })
    }
  }

  return rows
}

/**
 * One winner per track. An announced overall winner (podium mode) or an
 * announced track winner (tracks mode) leads its own track — so the champion
 * never appears to lose its own category on the same page that crowns it,
 * and a track's declared winner is never outranked by score inside its own
 * table. Tracks with no announced winner go to their highest-ranked team.
 *
 * `announcedTeamIds` carries the tracks-mode announcements — `ranking`
 * itself never marks those rows `basis: "announced"` (see `buildRanking`),
 * so without this second signal a tracks-mode ranking would look identical
 * to an unpublished one and every track would fall back to score order.
 * Podium mode does not need it: those rows already carry `basis: "announced"`
 * on `ranking`, so an empty default set changes nothing.
 */
export function buildTrackWinners(
  ranking: RankedTeam[],
  announcedTeamIds: ReadonlySet<string> = new Set()
): ResultsTrackWinner[] {
  const best = new Map<string, ResultsTrackWinner>()

  // First pass: an announced winner leads its own track regardless of where
  // it falls in `ranking` — podium mode already sorts those rows first, but
  // tracks mode does not, since that ranking is pure score order throughout.
  // Two announced teams landing in the same track cannot both lead it; the
  // first one reached in `ranking` order wins.
  for (const row of ranking) {
    if (best.has(row.track)) continue
    if (row.basis !== "announced" && !announcedTeamIds.has(row.teamId)) continue
    best.set(row.track, {
      track: row.track,
      teamId: row.teamId,
      projectName: row.projectName,
      basis: "announced",
    })
  }

  // Second pass: tracks with no announced winner go to their highest-ranked
  // team — `ranking` is already ordered by score (or announced-then-score in
  // podium mode), so the first sighting of a track here is its winner.
  for (const row of ranking) {
    if (best.has(row.track)) continue
    best.set(row.track, {
      track: row.track,
      teamId: row.teamId,
      projectName: row.projectName,
      basis: "score",
    })
  }

  return [...best.values()].sort((a, b) => a.track.localeCompare(b.track))
}

/** A ranking row as participants may receive it. */
export type PublicRankedTeam = Omit<RankedTeam, "average">

/**
 * A team's placing within its track, or `null` when the snapshot does not
 * mention the team at all (never submitted, or a stale id).
 *
 * Position is the team's index among the ranking rows that share its track,
 * in ranking order — announced winners first, then by score — which is
 * exactly how `buildTrackWinners` picks a track's winner. One deliberate
 * extra: the entry named in `snapshot.trackWinners` is moved to the front of
 * its track before positions are counted. For `announced`/`score` winners
 * that is a no-op; for an `organiser`-assigned winner it is what keeps
 * position 1 equal to the track winner every other artefact names, so no
 * team is ever told "runner-up" under a headline that crowns it.
 */
export function standingFor(snapshot: ResultsSnapshot, teamId: string): Placement | null {
  const row = snapshot.ranking.find((r) => r.teamId === teamId)
  if (!row) {
    const unranked = (snapshot.unranked ?? []).find((u) => u.teamId === teamId)
    return unranked ? { kind: "participant", track: unranked.track } : null
  }

  const inTrack = snapshot.ranking.filter((r) => r.track === row.track)
  const winnerId = snapshot.trackWinners.find((w) => w.track === row.track)?.teamId
  const ordered =
    winnerId && inTrack.some((r) => r.teamId === winnerId)
      ? [...inTrack.filter((r) => r.teamId === winnerId), ...inTrack.filter((r) => r.teamId !== winnerId)]
      : inTrack

  return {
    kind: "ranked",
    track: row.track,
    position: ordered.findIndex((r) => r.teamId === teamId) + 1,
    of: ordered.length,
    overallRank: row.rank,
    announced: snapshot.overall.some((w) => w.teamId === teamId),
  }
}

/**
 * What a team may be TOLD about its placing. Equal to `standingFor` in the
 * podium and tracks modes. In champion mode (founder ruling, 2026-12-04: "the
 * only placings anywhere are the champion and one winner per track") every
 * team below its track's winner loses its track position and overall rank, so
 * no email, card, page or preview can print "runner-up", "2nd" or "of N
 * overall". This is the one decision point; surfaces read the placement and
 * never test the mode themselves.
 */
export function placementFor(snapshot: ResultsSnapshot, teamId: string): Placement | null {
  const standing = standingFor(snapshot, teamId)
  if (standing?.kind !== "ranked" || (snapshot.announcementMode ?? "podium") !== "champion") return standing
  return { ...standing, position: standing.position === 1 ? 1 : null, overallRank: null }
}

/**
 * A ranking row as the member results page shows it: the public row plus
 * the team's placing within its track, counted the way `placementFor`
 * counts it (the named track winner first, then score order), so the
 * "Track position" column can never contradict the winners above it. A
 * position, not a score.
 */
export type MemberRankedTeam = PublicRankedTeam & {
  /** 1-based position within `track`. */
  trackPosition: number
  /** How many ranked teams share `track`. */
  trackOf: number
}

/**
 * The ranking with scores removed, for anything that crosses the wire to a
 * participant.
 *
 * `average` orders the ranking and must stay in the stored snapshot — the
 * ordering has to be reproducible from what was published. But sending it to a
 * browser would let anyone with devtools read every team's score off a page
 * that shows none, which is the contradiction the announced-winner override
 * exists to remove. Strip it here, once, rather than trusting each route to
 * remember.
 *
 * Built field-by-field rather than destructure-and-omit: this project's
 * eslint config runs `@typescript-eslint/no-unused-vars` with no
 * `varsIgnorePattern`, so a discarded `average` binding — even underscore-
 * prefixed — would still surface as a lint warning.
 */
export function toPublicRanking(ranking: RankedTeam[]): PublicRankedTeam[] {
  return ranking.map((row) => ({
    rank: row.rank,
    teamId: row.teamId,
    projectName: row.projectName,
    track: row.track,
    basis: row.basis,
  }))
}

/**
 * The two streams of written feedback a team may receive, kept apart by
 * construction (see @/lib/impact-lab/reviews): a judge's own quoted words
 * under that judge's name, and the community's review under the community's.
 */
export interface TeamFeedback {
  /** Notes a judge actually wrote, quoted (spelling/casing corrected only). */
  judgeNotes: TeamJudgeNote[]
  /** The approved community review, or null when none is approved yet. */
  review: string | null
}

/** The community review as one participant receives it — text plus signer. */
export interface TeamReviewPayload {
  text: string
  /** Always REVIEW_SIGNATURE — carried in-band so the label crosses the wire with the words. */
  signedBy: string
}

/** The published result as one participant may receive it. Flat member shape — no `data` wrapper. */
export interface MemberResultsPayload {
  success: true
  published: boolean
  results?: {
    publishedAt: string
    /**
     * Not optional here the way it is on the stored snapshot: `buildMemberPayload`
     * always defaults a missing snapshot value to `"podium"` before this
     * payload is built (see `ResultsSnapshot.announcementMode`'s own doc
     * comment), so every reader downstream — `ResultsView`, `resultsViewCopy.ts`
     * — can rely on it being present rather than re-deriving the same default.
     */
    announcementMode: "podium" | "tracks" | "champion"
    overall: AnnouncedWinner[]
    trackWinners: ResultsTrackWinner[]
    ranking: MemberRankedTeam[]
    /** Teams that took part but were never scored. Empty on most snapshots. */
    unranked: UnrankedTeam[]
    /** The winners as Build Day cards. Attached by the route, which holds the card URLs. */
    cards?: WinnerCards
    /** The judges' commendations, teamId to text, when any were written. Public: the exports print them too. */
    commendations?: Record<string, string>
  }
  /**
   * True when the viewer was on a team in the frozen run, whether or not
   * that team is ranked — so the page can say "your team did not submit"
   * to a member whose team never reached the ranking, and nothing to a
   * member who had no team.
   */
  viewerHadTeam: boolean
  yourTeam?: {
    teamId: string
    projectName: string
    /**
     * Absent exactly when this team is in `unranked` — it took part and no
     * judge ever scored it, so there is no rank, no criterion average and no
     * range to show. The view says so in words instead of rendering zeros
     * that would read as an earned result.
     */
    card?: MemberTeamCard
    /** True when this team took part but was not scored in the finals. */
    unranked?: true
    /** Solo events: what the viewer themselves sent. */
    entry?: OwnEntry
    /** Present only when a judge left a note on this team. */
    judgeNotes?: TeamJudgeNote[]
    /** Present only when the organiser has approved this team's review. */
    review?: TeamReviewPayload
    /** The team's own public cards, one per honour. Attached by the route for a ranked team with a card URL. */
    cards?: YourTeamCards
    /**
     * The team's own showcase consent for the public Projects tab — always
     * present whenever `yourTeam` is, ranked or not, so the dashboard toggle
     * always has a definite state to render rather than an absent field it
     * would have to default itself. `by` is `null` when not showcased, or
     * when showcased under the legacy `true` shape with no attribution.
     */
    showcase: { on: boolean; by: "team" | "organiser" | null }
  }
}

/**
 * The published result as one participant may receive it.
 *
 * Lives here rather than inline in the route so the privacy properties can be
 * asserted: the snapshot holds every team's private card and a score on every
 * ranking row, and neither may cross the wire. Building the payload by naming
 * each field — never by spreading the snapshot — means a field added to the
 * snapshot later does not leak by default.
 *
 * `viewerTeamId` is the caller's own team, or `null` when it could not be
 * resolved (not registered, not on a team in the frozen run, or a stale id).
 * `yourTeam` is omitted from the returned object entirely in that case, and
 * also when the resolved team has neither a card nor a place in `unranked` —
 * never set to `null` or an empty object, so `"yourTeam" in payload` is the
 * true test of whether anything was attached.
 *
 * A team in `unranked` gets a `yourTeam` WITHOUT a card. That is the one case
 * where a ranking row is not required: the team took part, nobody scored it,
 * and telling its members nothing at all is worse than telling them that.
 */
export function buildMemberPayload(
  snapshot: ResultsSnapshot,
  viewerTeamId: string | null,
  /**
   * Written feedback for the viewer's own team ONLY — the caller must never
   * pass another team's. It rides inside `yourTeam`, so a viewer with no
   * resolvable team can receive none of it by construction.
   */
  feedback?: TeamFeedback,
  /** A solo event: only what was announced, and no rank or score of anyone. */
  solo = false
): MemberResultsPayload {
  if (solo) return soloMemberPayload(snapshot, viewerTeamId, feedback)
  // Champion mode sends no rank of any team: not the ranking table, not the
  // viewer's own score rank. Winners come from `overall` and `trackWinners`.
  const championMode = (snapshot.announcementMode ?? "podium") === "champion"
  const payload: MemberResultsPayload = {
    success: true,
    published: true,
    results: {
      publishedAt: snapshot.publishedAt,
      announcementMode: snapshot.announcementMode ?? "podium",
      overall: snapshot.overall,
      trackWinners: snapshot.trackWinners,
      ranking: championMode ? [] : toPublicRanking(snapshot.ranking).map((row) => {
        const placement = standingFor(snapshot, row.teamId)
        // Every ranking row is `ranked` by construction; the fallback only
        // keeps the type honest.
        const inTrack =
          placement?.kind === "ranked" && placement.position !== null ? { position: placement.position, of: placement.of } : { position: row.rank, of: snapshot.ranking.length }
        return { ...row, trackPosition: inTrack.position, trackOf: inTrack.of }
      }),
      unranked: snapshot.unranked ?? [],
    },
    viewerHadTeam: viewerTeamId !== null,
  }
  if (snapshot.commendations && Object.keys(snapshot.commendations).length > 0 && payload.results) {
    payload.results.commendations = snapshot.commendations
  }

  const card = viewerTeamId ? snapshot.perTeam[viewerTeamId] : undefined
  const rankingRow = viewerTeamId
    ? snapshot.ranking.find((r) => r.teamId === viewerTeamId)
    : undefined
  const unrankedRow = viewerTeamId
    ? (snapshot.unranked ?? []).find((r) => r.teamId === viewerTeamId)
    : undefined

  if (viewerTeamId && card && rankingRow) {
    payload.yourTeam = {
      teamId: viewerTeamId,
      projectName: rankingRow.projectName,
      card: championMode
        ? { criterionAverages: card.criterionAverages, low: card.low, high: card.high, basis: card.basis }
        : card,
      showcase: { on: isShowcased(snapshot, viewerTeamId), by: showcaseGrantedBy(snapshot, viewerTeamId) },
    }
  } else if (viewerTeamId && unrankedRow) {
    payload.yourTeam = {
      teamId: viewerTeamId,
      projectName: unrankedRow.projectName,
      unranked: true,
      showcase: { on: isShowcased(snapshot, viewerTeamId), by: showcaseGrantedBy(snapshot, viewerTeamId) },
    }
  }

  // Judge notes and the community review ride on whichever branch attached a
  // team. An unscored team can still have been written to — a judge may have
  // left a note without completing a sheet — and withholding those words is
  // exactly the silence this branch exists to end.
  if (payload.yourTeam) {
    if (feedback && feedback.judgeNotes.length > 0) {
      payload.yourTeam.judgeNotes = feedback.judgeNotes
    }
    if (feedback && feedback.review !== null) {
      payload.yourTeam.review = { text: feedback.review, signedBy: REVIEW_SIGNATURE }
    }
  }

  return payload
}

/**
 * A solo event's results as anyone may receive them: the announced winners,
 * and for the viewer their own entry and the judges' notes. No ranking, rank,
 * score or community review, built field by field like the payload above.
 */
function soloMemberPayload(snapshot: ResultsSnapshot, viewerTeamId: string | null, feedback?: TeamFeedback): MemberResultsPayload {
  const overall = snapshot.overall.length > 0 ? announcedWinners(snapshot) : []
  const announced = new Set(announcedWinners(snapshot).map((w) => w.teamId))
  const commendation = viewerTeamId ? snapshot.commendations?.[viewerTeamId] : undefined
  const payload: MemberResultsPayload = {
    success: true,
    published: true,
    results: {
      publishedAt: snapshot.publishedAt,
      announcementMode: snapshot.announcementMode ?? "podium",
      overall,
      // With an overall winner named, the one track would say it twice.
      trackWinners: overall.length > 0 ? [] : snapshot.trackWinners.filter((w) => announced.has(w.teamId)),
      ranking: [],
      unranked: [],
      ...(commendation && viewerTeamId ? { commendations: { [viewerTeamId]: commendation } } : {}),
    },
    viewerHadTeam: viewerTeamId !== null,
  }
  const row = viewerTeamId
    ? [...snapshot.ranking, ...(snapshot.unranked ?? [])].find((r) => r.teamId === viewerTeamId)
    : undefined
  if (viewerTeamId && row) {
    payload.yourTeam = {
      teamId: viewerTeamId,
      projectName: row.projectName,
      ...(feedback && feedback.judgeNotes.length > 0 ? { judgeNotes: feedback.judgeNotes } : {}),
      showcase: { on: isShowcased(snapshot, viewerTeamId), by: showcaseGrantedBy(snapshot, viewerTeamId) },
    }
  }
  return payload
}

export interface OwnEntry {
  link: string | null
  answers: { heading: string; text: string }[]
}

/**
 * Adds the viewer's own solo entry, scored or not. An address that was never
 * proven gets nothing of its own back: the entry may belong to its real owner.
 */
export function withOwnEntry(
  payload: MemberResultsPayload,
  viewer: {
    teamId: string | null
    proven: boolean
    entry: EntryView | null
    questions: readonly Pick<EntryQuestion, "key" | "heading">[]
  }
): MemberResultsPayload {
  const { yourTeam, ...rest } = payload
  if (!viewer.proven) return { ...rest, viewerHadTeam: false }
  const { teamId, entry } = viewer
  if (!teamId || !entry) return payload
  return {
    ...rest,
    yourTeam: {
      ...(yourTeam ?? { teamId, showcase: { on: false, by: null } }),
      projectName: entry.projectName,
      entry: { link: entry.link || null, answers: viewer.questions.map((q) => ({ heading: q.heading, text: entry[q.key] })) },
    },
  }
}

/**
 * Cheap duck-typed shape check on a stored `resultsSnapshot` JSON value before
 * it is cast to `ResultsSnapshot`. Not full schema validation — just enough
 * that a malformed or legacy-shaped snapshot fails cleanly wherever it is
 * read (the notify route, the email preview route) rather than throwing an
 * unhandled exception mid-request (e.g. on `snapshot.perTeam[id]` for a
 * `perTeam` that isn't actually an object).
 */
export function isResultsSnapshot(value: unknown): value is ResultsSnapshot {
  if (typeof value !== "object" || value === null) return false
  const v = value as Record<string, unknown>
  return (
    Array.isArray(v.overall) &&
    Array.isArray(v.trackWinners) &&
    Array.isArray(v.ranking) &&
    typeof v.perTeam === "object" &&
    v.perTeam !== null
  )
}

/** A commendation is one to `COMMENDATION_MAX` characters once trimmed. */
export const COMMENDATION_MAX = 400

/**
 * The judges' commendations after an organiser's edit: `patch` maps a
 * teamId to its new text (trimmed; an empty string deletes that team's
 * entry). Every patched teamId must be in the snapshot's ranking, or the
 * whole patch is refused and nothing changes. Pure: the route validates the
 * shape, this decides the outcome.
 */
export function mergeCommendations(
  snapshot: Pick<ResultsSnapshot, "ranking" | "commendations">,
  patch: Record<string, string>
): { ok: true; commendations: Record<string, string> } | { ok: false; error: string } {
  const ranked = new Set(snapshot.ranking.map((r) => r.teamId))
  const unknown = Object.keys(patch).filter((teamId) => !ranked.has(teamId))
  if (unknown.length > 0) {
    return { ok: false, error: `Not in this run's ranking: ${unknown.join(", ")}` }
  }
  const next: Record<string, string> = { ...(snapshot.commendations ?? {}) }
  for (const [teamId, raw] of Object.entries(patch)) {
    const text = raw.trim()
    if (text === "") {
      delete next[teamId]
    } else if (text.length > COMMENDATION_MAX) {
      return { ok: false, error: `A commendation is at most ${COMMENDATION_MAX} characters (${teamId}).` }
    } else {
      next[teamId] = text
    }
  }
  return { ok: true, commendations: next }
}

/** `true` for either shape a present `showcase` entry can hold — legacy `true`, or a `ShowcaseEntry`. */
function hasShowcaseConsent(value: true | ShowcaseEntry | undefined): value is true | ShowcaseEntry {
  return value === true || (typeof value === "object" && value !== null)
}

/**
 * Whether a team is showcased — the one test every reader of
 * `ResultsSnapshot.showcase` must use, rather than comparing the stored
 * value directly: it reads correctly whether the entry is the legacy `true`
 * or a `ShowcaseEntry`. `buildEventProjects` (event-projects.ts) and the
 * admin Cards tab both call this.
 */
export function isShowcased(snapshot: Pick<ResultsSnapshot, "showcase">, teamId: string): boolean {
  return hasShowcaseConsent(snapshot.showcase?.[teamId])
}

/**
 * Who granted a team's showcase consent — `null` when the team is not
 * showcased, or was showcased under the legacy `true` shape, which carries
 * no attribution. Lets the admin Cards tab and the member results payload
 * both label a row "team" or "organiser" without reaching into the raw
 * `showcase` map themselves.
 */
export function showcaseGrantedBy(snapshot: Pick<ResultsSnapshot, "showcase">, teamId: string): "team" | "organiser" | null {
  const entry = snapshot.showcase?.[teamId]
  return entry && typeof entry === "object" ? entry.by : null
}

/**
 * Every teamId this run's public artefacts may name — every ranked team plus
 * every unranked participant. Showcase consent is not a claim about how a
 * team placed, so it is offered to both: a team that submitted but was never
 * scored still gets a row on the public Projects tab (`buildEventProjects`
 * includes every submission, ranked or not), and must be able to opt in or
 * out of it exactly like a ranked team can. This is deliberately WIDER than
 * `mergeCommendations`'s own known-team check, which stays ranking-only — a
 * commendation is a judgement about scored performance, and an unscored team
 * has none to receive.
 */
function knownShowcaseTeamIds(snapshot: Pick<ResultsSnapshot, "ranking" | "unranked">): Set<string> {
  return new Set([
    ...snapshot.ranking.map((r) => r.teamId),
    ...(snapshot.unranked ?? []).map((u) => u.teamId),
  ])
}

/**
 * The showcase consent after an edit: `patch` maps a teamId to whether its
 * full submission — description, community review, links — should appear on
 * the public Projects tab (see `buildEventProjects` in event-projects.ts,
 * the only reader of the gate itself). Every patched teamId must be a team
 * this run actually names (`knownShowcaseTeamIds`), or the whole patch is
 * refused and nothing changes — same all-or-nothing refusal
 * `mergeCommendations` gives for an unknown teamId. `by` records who is
 * granting it: `"team"` from the member route, `"organiser"` from the admin
 * Cards tab — stamped once per patch call, not per team, so a batch write
 * carries one consistent timestamp. `false` removes that team's entry
 * rather than storing a falsy value. Pure: the route validates the request
 * shape, this decides the outcome.
 */
export function applyShowcasePatch(
  snapshot: Pick<ResultsSnapshot, "ranking" | "unranked" | "showcase">,
  patch: Record<string, boolean>,
  by: "team" | "organiser"
): { ok: true; showcase: Record<string, true | ShowcaseEntry> } | { ok: false; error: string } {
  const known = knownShowcaseTeamIds(snapshot)
  const unknown = Object.keys(patch).filter((teamId) => !known.has(teamId))
  if (unknown.length > 0) {
    return { ok: false, error: `Not in this run's results: ${unknown.join(", ")}` }
  }
  const next: Record<string, true | ShowcaseEntry> = { ...(snapshot.showcase ?? {}) }
  const at = new Date().toISOString()
  for (const [teamId, value] of Object.entries(patch)) {
    if (value) {
      next[teamId] = { by, at }
    } else {
      delete next[teamId]
    }
  }
  return { ok: true, showcase: next }
}

/**
 * A rebuilt snapshot with the previous one's commendations carried over:
 * `buildSnapshot` knows nothing about them, so a correction that rebuilt
 * the placings would otherwise silently drop what an organiser wrote.
 * Only teams still in the new ranking keep theirs. The key is omitted, not
 * set to `{}`, when there is nothing to carry, so a snapshot that never had
 * one stays byte-for-byte as `buildSnapshot` made it.
 */
export function carryCommendations(previous: Pick<ResultsSnapshot, "commendations"> | null, next: ResultsSnapshot): ResultsSnapshot {
  const ranked = new Set(next.ranking.map((r) => r.teamId))
  const kept = Object.fromEntries(
    Object.entries(previous?.commendations ?? {}).filter(([teamId, text]) => ranked.has(teamId) && text.trim() !== "")
  )
  if (Object.keys(kept).length === 0) return next
  return { ...next, commendations: kept }
}

/**
 * A rebuilt snapshot with the previous one's showcase consent carried over:
 * `buildSnapshot` knows nothing about it, so a correction that rebuilt the
 * placings would otherwise silently un-showcase every team that opted in.
 * Only teams `knownShowcaseTeamIds` still names in the new snapshot (ranked
 * OR unranked — see that function's own comment) keep theirs. The key is
 * omitted, not set to `{}`, when there is nothing to carry, so a snapshot
 * that never had one stays byte-for-byte as `buildSnapshot` made it — same
 * convention as `carryCommendations`.
 */
export function carryShowcase(previous: Pick<ResultsSnapshot, "showcase"> | null, next: ResultsSnapshot): ResultsSnapshot {
  const known = knownShowcaseTeamIds(next)
  const kept = Object.fromEntries(
    Object.entries(previous?.showcase ?? {}).filter(([teamId, value]) => known.has(teamId) && hasShowcaseConsent(value))
  ) as Record<string, true | ShowcaseEntry>
  if (Object.keys(kept).length === 0) return next
  return { ...next, showcase: kept }
}

export function buildSnapshot(input: ResultsInput): ResultsSnapshot {
  const mode = input.announcementMode ?? "podium"
  const ranking = buildRanking(input)
  const standingById = new Map(input.standings.map((s) => [s.teamId, s]))

  // Which ids `buildTrackWinners` must treat as "the panel named this team
  // for its track": in every mode but `"champion"` that is exactly
  // `announcedTeamIds` (podium mode's champion already carries `basis:
  // "announced"` on its own ranking row, so passing it again here is a
  // harmless no-op; tracks mode's ids ARE the per-track announcements).
  // `"champion"` mode is the one case where the two id lists differ: the
  // champion (`announcedTeamIds`, one id) plus every other announced track
  // winner (`announcedTrackWinnerIds`) both need `basis: "announced"`.
  const trackWinnerAnnouncedIds =
    mode === "champion"
      ? new Set([...input.announcedTeamIds, ...(input.announcedTrackWinnerIds ?? [])])
      : new Set(input.announcedTeamIds)

  const perTeam: Record<string, TeamCard> = {}
  for (const row of ranking) {
    const standing = standingById.get(row.teamId)
    const range = input.range.get(row.teamId)
    perTeam[row.teamId] = {
      rank: row.rank,
      criterionAverages: standing?.criterionAverages ?? {},
      low: range?.low ?? null,
      high: range?.high ?? null,
      basis: input.writeupOnly.has(row.teamId) ? "submission" : "demo",
    }
  }

  // Ranked teams cannot also be unranked. The publish route already excludes
  // announced winners, but a ranking row can arrive from a standings row too,
  // so the snapshot filters again rather than trusting its caller.
  const rankedIds = new Set(ranking.map((row) => row.teamId))
  const unranked: UnrankedTeam[] = (input.unrankedTeamIds ?? [])
    .filter((teamId) => !rankedIds.has(teamId))
    .map((teamId) => {
      const meta = metaOf(input, teamId)
      return {
        teamId,
        projectName: meta.projectName,
        track: meta.track || trackOf(meta.projectName),
      }
    })

  return {
    publishedAt: input.publishedAt,
    announcementMode: mode,
    // Tracks mode has no overall podium — publishing one anyway is exactly
    // the bug this field exists to remove (see the module doc comment).
    overall:
      mode === "tracks"
        ? []
        : input.announcedTeamIds.map((teamId, i) => ({
            rank: i + 1,
            teamId,
            projectName: metaOf(input, teamId).projectName,
          })),
    trackWinners: buildTrackWinners(ranking, trackWinnerAnnouncedIds),
    ranking,
    perTeam,
    unranked,
  }
}
