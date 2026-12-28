import { apiGet } from "../api"
import type { TeamStanding } from "@/lib/impact-lab/judging"

export interface PublishTeam {
  teamId: string
  teamName: string
  /** Resolved by the judging route from the team's `trackKey`, not parsed here. */
  track: string
  memberCount: number
  submission: { projectName: string } | null
}

export interface JudgingData {
  finalRunId: string | null
  teams: PublishTeam[]
  standings: TeamStanding[]
}

export interface PublishStatus {
  published: boolean
  publishedAt: string | null
  recipients: number
}

export interface PublishResponse {
  publishedAt: string
  recipients: number
  /** How many teams were published as unscored participants. */
  unranked: number
}

export const EMPTY_RESULTS_INPUT_EXTRAS = {
  publishedAt: new Date(0).toISOString(),
  writeupOnly: new Set<string>(),
  range: new Map<string, { low: number; high: number }>(),
}

/** Mirrors `src/lib/impact-lab/tracks.ts`'s `Track` — only the fields this screen needs. */
export interface EventTrack {
  key: string
  label: string
}

/** The event's declared tracks for this cohort — `[]` for an event with none configured. */
export async function loadEventTracks(cohort: string): Promise<EventTrack[]> {
  const data = await apiGet<{ events: { cohort: string; tracks?: EventTrack[] }[] }>(
    "/api/admin/impact-lab/events"
  )
  return data.events.find((e) => e.cohort === cohort)?.tracks ?? []
}

export function teamOptionLabel(t: PublishTeam): string {
  return t.submission ? `${t.teamName} — ${t.submission.projectName}` : t.teamName
}

/** What a solo event publishes when fewer than three places are picked. */
export function soloPlacesNote(announcedTeamIds: readonly string[], teams: readonly PublishTeam[]): string {
  if (announcedTeamIds.length === 0) return "No places will be published, so nobody is named. Confirm this is intended."
  const named = announcedTeamIds.map(
    (id, i) => `${["1st", "2nd", "3rd"][i]} place, ${teams.find((t) => t.teamId === id)?.teamName ?? id}`
  )
  const count = named.length === 1 ? "1 place" : `${named.length} places`
  return `${count} will be published: ${named.join("; ")}. Nobody else is named.`
}

/** What `AnnouncementSelector` reports upward — enough to publish or correct with. */
export interface AnnouncementSelection {
  mode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  /**
   * The track winners announced alongside the champion, in `"champion"` mode
   * only — always `[]` in every other mode. See
   * `ResultsInput.announcedTrackWinnerIds`.
   */
  announcedTrackWinnerIds: string[]
  /**
   * True only when the operator is knowingly publishing an overall podium
   * that has the exact Impact Lab 02 fingerprint (ticked count equals track
   * count, every ticked team in a distinct track) — mirrors
   * `looksLikePerTrackWinners` in `@/lib/impact-lab/results-input` (not
   * imported directly: that module also carries a Prisma type import, and
   * this client component should not depend on where that boundary sits).
   * Both `publish/route.ts` and `correct/route.ts` run the same check
   * server-side and refuse without this flag — sending it here only when the
   * auto-preselect above was actually overridden, never by default, keeps
   * the server the actual source of truth.
   */
  confirmPodium: boolean
}

/**
 * Mirrors `looksLikePerTrackWinners` (`@/lib/impact-lab/results-input`) —
 * same fingerprint, same doc comment reasoning. Duplicated rather than
 * imported so this "use client" component never pulls in a module that also
 * carries a Prisma type import; keep the two in sync (see
 * `results-input.test.ts` for the canonical test coverage of this shape).
 */
export function looksLikeTrackWinners(
  announcedTeamIds: readonly string[],
  trackByTeamId: ReadonlyMap<string, string>,
  trackCount: number
): boolean {
  if (announcedTeamIds.length === 0 || trackCount < 2) return false
  if (announcedTeamIds.length !== trackCount) return false
  const picked = announcedTeamIds.map((id) => trackByTeamId.get(id))
  if (picked.some((t) => t === undefined)) return false
  return new Set(picked).size === picked.length
}

export const PODIUM_LABELS = ["1st place (announced)", "2nd place (announced)", "3rd place (announced)"]
