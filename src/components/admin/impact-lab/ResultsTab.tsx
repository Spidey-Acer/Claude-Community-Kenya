"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageSquareText,
  Save,
  Send,
  Sparkles,
  Trophy,
} from "lucide-react"
import { apiGet, apiSend } from "./api"
import { collapseAll, expandAll, reviewExcerpt, toggleOpen, type OpenSet } from "./reviewCollapse"
import { cn } from "@/lib/utils"
import type { SerializedRubric, TeamStanding } from "@/lib/impact-lab/judging"
import { buildRanking, buildTrackWinners, toPublicRanking, type ResultsInput } from "@/lib/impact-lab/results"
// Type-only: publish-readiness runs on the server (it reaches node:crypto via result-card).
import type { CardPreview, ReadinessAck, ReadinessIssue } from "@/lib/impact-lab/publish-readiness"

interface AwaitingTeam {
  teamId: string
  teamName: string
  projectName: string
  repoUrl: string
  demoUrl: string | null
  submission: Record<string, string>
}

interface DraftResult {
  scores: Record<string, number>
  reasoning: Record<string, string>
}

interface TeamDraftState {
  scores: Partial<Record<string, number>>
  reasoning: Record<string, string>
  drafting: boolean
  saving: boolean
  error: string | null
}

function emptyState(): TeamDraftState {
  return {
    scores: {},
    reasoning: {},
    drafting: false,
    saving: false,
    error: null,
  }
}

/**
 * Section: teams awaiting a score.
 *
 * Four teams submitted and no judge ever reached their table. Kept as its own
 * component (rather than inlined in ResultsTab) so Task 7 can append a second
 * section without touching this one.
 */
function AwaitingScoreSection({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<AwaitingTeam[] | null>(null)
  const [rubric, setRubric] = useState<SerializedRubric | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, TeamDraftState>>({})
  // Persists after a team's card is removed from the list, so pressing Save
  // has a confirmation that outlives the card it belonged to.
  const [savedTeams, setSavedTeams] = useState<{ teamId: string; teamName: string }[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await apiGet<{ teams: AwaitingTeam[]; rubric: SerializedRubric }>(
        `/api/admin/impact-lab/judging/writeup?cohort=${cohort}`
      )
      setTeams(data.teams)
      setRubric(data.rubric)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load teams awaiting a score")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const stateFor = useCallback(
    (teamId: string): TeamDraftState => drafts[teamId] ?? emptyState(),
    [drafts]
  )

  const patch = useCallback(
    (teamId: string, next: Partial<TeamDraftState>) => {
      setDrafts((prev) => ({ ...prev, [teamId]: { ...(prev[teamId] ?? emptyState()), ...next } }))
    },
    []
  )

  async function draft(teamId: string) {
    patch(teamId, { drafting: true, error: null })
    try {
      const result = await apiSend<DraftResult>(
        `/api/admin/impact-lab/judging/writeup?cohort=${cohort}`,
        "POST",
        { teamId, action: "draft" }
      )
      patch(teamId, {
        drafting: false,
        scores: result.scores,
        reasoning: result.reasoning,
      })
    } catch (e) {
      patch(teamId, {
        drafting: false,
        error: e instanceof Error ? e.message : "Could not draft scores for that team.",
      })
    }
  }

  function setScore(teamId: string, key: string, raw: string) {
    const current = stateFor(teamId)
    const nextScores = { ...current.scores }
    if (raw === "") {
      delete nextScores[key]
    } else {
      const value = Number(raw)
      if (!Number.isNaN(value)) nextScores[key] = value
    }
    patch(teamId, { scores: nextScores })
  }

  async function save(teamId: string) {
    const current = stateFor(teamId)
    const team = teams?.find((t) => t.teamId === teamId)
    patch(teamId, { saving: true, error: null })
    try {
      await apiSend(`/api/admin/impact-lab/judging/writeup?cohort=${cohort}`, "POST", {
        teamId,
        action: "save",
        scores: current.scores,
      })
      patch(teamId, { saving: false })
      if (team) setSavedTeams((prev) => [...prev, { teamId, teamName: team.teamName }])
      // The team no longer belongs in "awaiting a score" once it has one —
      // but the confirmation above the list stays, so the organiser sees the
      // save happened rather than the card just disappearing.
      setTeams((prev) => prev?.filter((t) => t.teamId !== teamId) ?? prev)
    } catch (e) {
      patch(teamId, {
        saving: false,
        error: e instanceof Error ? e.message : "That did not save.",
      })
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError || !teams || !rubric) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError ?? "No data"}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">
          Teams awaiting a score
        </h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          These teams submitted work but no judge ever reached their table. Without a
          score they would be published with no result at all.
        </p>
      </div>

      {savedTeams.length > 0 && (
        <div
          role="status"
          className="rounded border border-green-primary/30 bg-green-primary/10 p-3 text-[11px] font-body text-green-primary"
        >
          Saved as organiser review: {savedTeams.map((t) => t.teamName).join(", ")}
        </div>
      )}

      {teams.length === 0 ? (
        <p className="p-8 text-center text-sm font-body text-text-faint">
          Every submitted team has a score.
        </p>
      ) : (
        teams.map((team) => {
          const state = stateFor(team.teamId)
          const canSave = rubric.criteria.every((criterion) => {
            const value = state.scores[criterion.key]
            return (
              typeof value === "number" &&
              Number.isInteger(value) &&
              value >= criterion.min &&
              value <= criterion.max
            )
          })

          return (
            <div
              key={team.teamId}
              className="space-y-4 rounded-lg border border-border-default bg-bg-secondary p-4"
            >
              <div>
                <p className="text-[12px] font-body font-semibold text-text-primary">
                  {team.teamName}
                </p>
                <p className="text-[11px] font-body text-text-dim">{team.projectName}</p>
                <div className="mt-1 flex flex-wrap gap-3 text-[11px] font-body">
                  <a
                    href={team.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan underline"
                  >
                    repo
                  </a>
                  {team.demoUrl && (
                    <a
                      href={team.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cyan underline"
                    >
                      demo link
                    </a>
                  )}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(team.submission).map(([label, value]) => (
                  <div key={label} className="rounded border border-border-default bg-bg-card p-3">
                    <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
                      {label}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-[11px] font-mono text-text-secondary">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void draft(team.teamId)}
                disabled={state.drafting}
                className="flex items-center gap-2 rounded border border-cyan/30 bg-cyan/10 px-3 py-2 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {state.drafting ? "Drafting…" : "Draft with Claude"}
              </button>

              <p className="text-[11px] font-body text-amber">
                Claude drafts. You decide. Nothing is saved until you press Save.
              </p>

              <div className="space-y-3">
                {rubric.criteria.map((criterion) => (
                  <div
                    key={criterion.key}
                    className="grid gap-2 sm:grid-cols-[180px_80px_1fr] sm:items-start"
                  >
                    <label
                      htmlFor={`${team.teamId}-${criterion.key}`}
                      className="text-[11px] font-body text-text-primary"
                    >
                      {criterion.label}
                      <span className="ml-1 text-text-faint">· {criterion.weight}pts</span>
                    </label>
                    <input
                      id={`${team.teamId}-${criterion.key}`}
                      type="number"
                      min={criterion.min}
                      max={criterion.max}
                      step={1}
                      value={state.scores[criterion.key] ?? ""}
                      onChange={(e) => setScore(team.teamId, criterion.key, e.target.value)}
                      className="w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
                    />
                    <p className="text-[11px] font-body text-text-dim">
                      {state.reasoning[criterion.key] ?? ""}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void save(team.teamId)}
                  disabled={!canSave || state.saving}
                  className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
                >
                  <Save className="h-3.5 w-3.5" />
                  {state.saving ? "Saving…" : "Save"}
                </button>
                {state.error && (
                  <span role="alert" className="text-[11px] font-body text-red">
                    {state.error}
                  </span>
                )}
              </div>
            </div>
          )
        })
      )}
    </div>
  )
}

// ─── Publish ──────────────────────────────────────────────────────────────

interface PublishTeam {
  teamId: string
  teamName: string
  /** Resolved by the judging route from the team's `trackKey`, not parsed here. */
  track: string
  memberCount: number
  submission: { projectName: string } | null
}

interface JudgingData {
  finalRunId: string | null
  teams: PublishTeam[]
  standings: TeamStanding[]
}

interface PublishStatus {
  published: boolean
  publishedAt: string | null
  recipients: number
}

interface PublishResponse {
  publishedAt: string
  recipients: number
  /** How many teams were published as unscored participants. */
  unranked: number
}

const EMPTY_RESULTS_INPUT_EXTRAS = {
  publishedAt: new Date(0).toISOString(),
  writeupOnly: new Set<string>(),
  range: new Map<string, { low: number; high: number }>(),
}

/** Mirrors `src/lib/impact-lab/tracks.ts`'s `Track` — only the fields this screen needs. */
interface EventTrack {
  key: string
  label: string
}

/** The event's declared tracks for this cohort — `[]` for an event with none configured. */
async function loadEventTracks(cohort: string): Promise<EventTrack[]> {
  const data = await apiGet<{ events: { cohort: string; tracks?: EventTrack[] }[] }>(
    "/api/admin/impact-lab/events"
  )
  return data.events.find((e) => e.cohort === cohort)?.tracks ?? []
}

function teamOptionLabel(t: PublishTeam): string {
  return t.submission ? `${t.teamName} — ${t.submission.projectName}` : t.teamName
}

/** What `AnnouncementSelector` reports upward — enough to publish or correct with. */
interface AnnouncementSelection {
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
function looksLikeTrackWinners(
  announcedTeamIds: readonly string[],
  trackByTeamId: ReadonlyMap<string, string>,
  trackCount: number
): boolean {
  if (announcedTeamIds.length === 0 || trackCount === 0) return false
  if (announcedTeamIds.length !== trackCount) return false
  const picked = announcedTeamIds.map((id) => trackByTeamId.get(id))
  if (picked.some((t) => t === undefined)) return false
  return new Set(picked).size === picked.length
}

const PODIUM_LABELS = ["1st place (announced)", "2nd place (announced)", "3rd place (announced)"]

/**
 * The team-picking widget shared by `PublishPanel` and `CorrectionPanel` — one
 * announcement-mode toggle plus the matching selection UI, so a publish and a
 * later correction can never disagree about what "tracks mode" even looks
 * like on screen.
 *
 * Owns its own selection state and reports only the derived
 * `{ mode, announcedTeamIds }` upward via `onChange` — the caller never feeds
 * a value back down, so there is no controlled-component loop to get wrong.
 *
 * Preselects "tracks" mode the moment the ticked podium slots are exactly one
 * team per track, in distinct tracks — the exact shape that silently produced
 * Impact Lab 02's wrong overall 1-2-3 (see the module doc comment on
 * `results.ts`). Never fires again once the operator has touched the mode
 * toggle themselves, so an explicit "podium" choice always sticks.
 */
/**
 * The "one winner per track" select grid — identical widget for "tracks"
 * mode (where it IS the whole announcement) and "champion" mode (where it
 * names the track winners announced alongside the champion). Both modes key
 * their selection by track label in the same `byTrack` state shape, so this
 * is one render function rather than two copies that could drift.
 */
function TrackPickerGrid({
  tracks,
  eligibleTeams,
  byTrack,
  onSelect,
}: {
  tracks: EventTrack[]
  eligibleTeams: PublishTeam[]
  byTrack: Record<string, string>
  onSelect: (trackLabel: string, teamId: string) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tracks.map((track) => {
        const options = eligibleTeams.filter((t) => t.track === track.label)
        const selected = byTrack[track.label] ?? ""
        return (
          <label key={track.key} className="block">
            <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
              {track.label} — winner
            </span>
            <select
              value={selected}
              onChange={(e) => onSelect(track.label, e.target.value)}
              className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            >
              <option value="">— not announced —</option>
              {options.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </select>
          </label>
        )
      })}
    </div>
  )
}

function AnnouncementSelector({
  eligibleTeams,
  tracks,
  onChange,
}: {
  eligibleTeams: PublishTeam[]
  tracks: EventTrack[]
  onChange: (selection: AnnouncementSelection) => void
}) {
  const [mode, setMode] = useState<"podium" | "tracks" | "champion">("podium")
  const [modeTouched, setModeTouched] = useState(false)
  const [podium, setPodium] = useState<[string, string, string]>(["", "", ""])
  // Shared by "tracks" mode (the whole announcement) and "champion" mode (the
  // track winners announced alongside the champion) — see `TrackPickerGrid`.
  const [byTrack, setByTrack] = useState<Record<string, string>>({})
  const [champion, setChampion] = useState("")

  const podiumIds = useMemo(() => podium.filter((id) => id !== ""), [podium])
  const trackByTeamId = useMemo(
    () => new Map(eligibleTeams.map((t) => [t.teamId, t.track])),
    [eligibleTeams]
  )

  const podiumLooksLikeTracks = useMemo(
    () => looksLikeTrackWinners(podiumIds, trackByTeamId, tracks.length),
    [podiumIds, trackByTeamId, tracks.length]
  )

  useEffect(() => {
    if (modeTouched) return
    if (!podiumLooksLikeTracks) return
    setMode("tracks")
    const next: Record<string, string> = {}
    for (const id of podiumIds) {
      const track = trackByTeamId.get(id)
      if (track) next[track] = id
    }
    setByTrack(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podiumLooksLikeTracks, podiumIds.join(","), modeTouched])

  const byTrackIds = useMemo(() => Object.values(byTrack).filter((id) => id !== ""), [byTrack])

  const announcedTeamIds = useMemo(() => {
    if (mode === "tracks") return byTrackIds
    if (mode === "champion") return champion ? [champion] : []
    return podiumIds
  }, [mode, byTrackIds, podiumIds, champion])

  // Only meaningful in "champion" mode — the track winners announced
  // alongside the champion. `[]` in every other mode (`buildSnapshot` ignores
  // it outside "champion" mode anyway, but sending it only where it applies
  // keeps the wire payload honest about what this mode actually means).
  const announcedTrackWinnerIds = mode === "champion" ? byTrackIds : []

  // True exactly when the operator has explicitly overridden the auto-detect
  // above back to "podium" despite the ticked teams matching the per-track
  // fingerprint — see `AnnouncementSelection.confirmPodium`'s own doc
  // comment for why this is safe to derive rather than a separate checkbox.
  // Scoped to "podium" mode only: the podium-lookalike guard the server
  // enforces never fires for "champion" mode (see `publish/route.ts`'s own
  // `mode === "podium"` scoping), so there is nothing here to override.
  const confirmPodium = mode === "podium" && podiumLooksLikeTracks

  useEffect(() => {
    onChange({ mode, announcedTeamIds, announcedTrackWinnerIds, confirmPodium })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, announcedTeamIds.join(","), announcedTrackWinnerIds.join(","), confirmPodium])

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          What was announced
        </span>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "tracks"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("tracks")
            }}
            className="accent-green-primary"
          />
          One winner per track
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "podium"}
            onChange={() => {
              setModeTouched(true)
              setMode("podium")
            }}
            className="accent-green-primary"
          />
          An overall podium (1st, 2nd, 3rd)
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "champion"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("champion")
            }}
            className="accent-green-primary"
          />
          A champion, plus a winner per track
        </label>
        {tracks.length === 0 && (
          <span className="text-[10px] font-body text-text-faint">
            (no tracks declared for this event — Events tab)
          </span>
        )}
      </div>

      {mode === "podium" && (
        <div className="grid gap-3 sm:grid-cols-3">
          {PODIUM_LABELS.map((label, i) => (
            <label key={label} className="block">
              <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
                {label}
              </span>
              <select
                value={podium[i]}
                onChange={(e) => {
                  const next: [string, string, string] = [...podium]
                  next[i] = e.target.value
                  setPodium(next)
                }}
                className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
              >
                <option value="">— not announced —</option>
                {eligibleTeams.map((t) => (
                  <option
                    key={t.teamId}
                    value={t.teamId}
                    disabled={podiumIds.includes(t.teamId) && t.teamId !== podium[i]}
                  >
                    {teamOptionLabel(t)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {mode === "tracks" && (
        <TrackPickerGrid
          tracks={tracks}
          eligibleTeams={eligibleTeams}
          byTrack={byTrack}
          onSelect={(trackLabel, teamId) =>
            setByTrack((prev) => ({ ...prev, [trackLabel]: teamId }))
          }
        />
      )}

      {mode === "champion" && (
        <div className="space-y-3">
          <label className="block max-w-xs">
            <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
              Champion (announced)
            </span>
            <select
              value={champion}
              onChange={(e) => setChampion(e.target.value)}
              className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            >
              <option value="">— not announced —</option>
              {eligibleTeams.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </select>
          </label>
          <TrackPickerGrid
            tracks={tracks}
            eligibleTeams={eligibleTeams}
            byTrack={byTrack}
            onSelect={(trackLabel, teamId) =>
              setByTrack((prev) => ({ ...prev, [trackLabel]: teamId }))
            }
          />
        </div>
      )}

      {mode === "podium" && announcedTeamIds.length !== 3 && (
        <p className="text-[11px] font-body text-amber">
          {announcedTeamIds.length} of the usual 3 announced winners selected. Publishing with
          fewer (or none) ranks everyone by score alone — confirm this is intended before
          continuing.
        </p>
      )}

      {mode === "champion" && champion === "" && (
        <p className="text-[11px] font-body text-amber">
          Pick the announced champion before publishing.
        </p>
      )}
      {mode === "champion" &&
        champion !== "" &&
        byTrack[trackByTeamId.get(champion) ?? ""] !== champion && (
          <p className="text-[11px] font-body text-amber">
            The champion&apos;s own track ({trackByTeamId.get(champion) ?? "unknown"}) needs the
            champion picked as its winner above too, or publishing will be refused.
          </p>
        )}

      {confirmPodium && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red/30 bg-red/10 p-3 text-[11px] font-body text-red"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            This selection is one winner per track — the shape that produced Impact Lab 02&apos;s
            wrong podium. You have switched back to &ldquo;overall podium&rdquo; anyway, so the
            server will require an explicit override to accept it. Only continue if the panel
            genuinely announced an overall 1st/2nd/3rd, not one winner per track.
          </span>
        </div>
      )}
    </div>
  )
}

/** One announced team's read-back, from `preview-email`'s own `headline` field. */
interface AnnouncementHeadlineRow {
  teamId: string
  projectName: string
  headline: string
}

/**
 * The sentence an operator reads before confirming — "ElimuTayari will be
 * told: Runner-up — 3rd overall." One row per announced team (podium mode),
 * per declared track winner (tracks mode — every id in `announcedTeamIds`
 * already IS that track's winner in this mode; see `AnnouncementSelector`),
 * or per champion-plus-track-winner (champion mode — the union of
 * `announcedTeamIds` (the champion) and `announcedTrackWinnerIds`, so the
 * champion's own headline and every other announced track winner's each get
 * their own row).
 *
 * This is the actual fix for Impact Lab 02 (3 September 2026): the operator
 * ticked three teams and never saw the consequence before publishing: the
 * wrong podium was only caught two days later by reading the PDF. Each
 * sentence here is read off `preview-email`'s own `headline` — the same
 * `Placement` the real email renders from — so what an organiser reads here
 * cannot disagree with what a team actually receives. Calls
 * `preview-email`'s GET only: no write, no enqueue, nothing to undo if the
 * organiser changes their mind before pressing confirm.
 */
function AnnouncementHeadlines({
  cohort,
  mode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  mode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  /** Only meaningful in "champion" mode — `[]` in every other mode. */
  announcedTrackWinnerIds: string[]
}) {
  const [rows, setRows] = useState<AnnouncementHeadlineRow[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Champion mode needs a readback for the champion AND every other
  // announced track winner — `announcedTeamIds` alone (just the champion)
  // would silently skip every track winner's own headline.
  const ids = useMemo(
    () => [...new Set([...announcedTeamIds, ...(mode === "champion" ? announcedTrackWinnerIds : [])])],
    [mode, announcedTeamIds, announcedTrackWinnerIds]
  )

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (ids.length === 0) {
        setRows(null)
        setError(null)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const announcedParam = encodeURIComponent(announcedTeamIds.join(","))
        const trackWinnersParam = encodeURIComponent(announcedTrackWinnerIds.join(","))
        const results = await Promise.all(
          ids.map((teamId) =>
            apiGet<PreviewEmailData>(
              `/api/admin/impact-lab/results/preview-email?cohort=${cohort}` +
                `&teamId=${encodeURIComponent(teamId)}&announced=${announcedParam}` +
                `&announcementMode=${mode}` +
                (mode === "champion" ? `&announcedTrackWinnerIds=${trackWinnersParam}` : "")
            )
          )
        )
        if (cancelled) return
        setRows(
          results.map((r, i) => ({
            teamId: ids[i],
            projectName: r.projectName,
            headline: r.headline,
          }))
        )
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not read back what each team would be told.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // `ids.join(",")` is the real dependency — re-fires exactly when the
    // selection's contents change, not on every render a new array identity
    // would otherwise trigger. Same pattern as `PreviewEmailPanel`'s own
    // effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cohort, mode, ids.join(",")])

  if (ids.length === 0) return null

  return (
    <div className="space-y-1.5 rounded border border-cyan/30 bg-cyan/10 p-3">
      <p className="text-[10px] font-body uppercase tracking-wider text-cyan">
        What each team will be told
      </p>
      {loading && (
        <p className="text-[11px] font-body text-text-dim">Reading back each team&apos;s email…</p>
      )}
      {error && (
        <p role="alert" className="text-[11px] font-body text-red">
          {error}
        </p>
      )}
      {rows?.map((row) => (
        <p key={row.teamId} className="text-[11px] font-body text-text-primary">
          <span className="font-semibold">{row.projectName}</span> will be told: {row.headline}
        </p>
      ))}
    </div>
  )
}

/**
 * Section: publish results. A one-way door — see the route's own header
 * comment for why the snapshot it writes is never recomputed afterwards.
 *
 * The ranking preview reuses `buildRanking`/`buildTrackWinners` from
 * `@/lib/impact-lab/results` directly (that module is pure and dependency-free
 * for exactly this reason) so what an organiser previews here is produced by
 * the same code that computes the stored snapshot, not a second
 * reimplementation that could quietly drift from it.
 */
/** What the publish route's dry run returns. */
interface ReadinessView {
  ready: boolean
  issues: ReadinessIssue[]
  cards: CardPreview[]
  recipients: number
}

const ACK_LABELS: Record<ReadinessAck, string> = {
  confirmNoWinners: "No winners were announced. Publish without any.",
  acknowledgeUnderJudged: "Publish these teams ranked on fewer judges.",
  acknowledgeTies: "Keep this tie order (set by team id).",
}

/**
 * Every pre-publish check the server runs, and what each card will print.
 * The server is the source of truth: this renders its dry run and never
 * re-derives a check, so the screen cannot say "ready" when the route
 * would refuse.
 */
function ReadinessPanel({
  readiness,
  checking,
  error,
  acks,
  onAck,
}: {
  readiness: ReadinessView | null
  checking: boolean
  error: string | null
  acks: Record<ReadinessAck, boolean>
  onAck: (ack: ReadinessAck, value: boolean) => void
}) {
  if (error) {
    return (
      <div role="alert" className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        Could not run the pre-publish checks: {error}
      </div>
    )
  }
  if (!readiness) {
    return (
      <p className="text-[11px] font-body text-text-faint">
        {checking ? "Running pre-publish checks…" : "Pre-publish checks have not run yet."}
      </p>
    )
  }

  const blocks = readiness.issues.filter((i) => i.level === "block")
  const warns = readiness.issues.filter((i) => i.level === "warn")

  return (
    <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
      <div className="flex items-center gap-2">
        {readiness.ready ? (
          <CheckCircle2 className="h-4 w-4 text-green-primary" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-red" />
        )}
        <p className="text-[11px] font-body font-semibold text-text-primary">
          {readiness.ready
            ? "Pre-publish checks pass"
            : `${blocks.filter((b) => !b.acknowledged).length} check${
                blocks.filter((b) => !b.acknowledged).length === 1 ? "" : "s"
              } block publishing`}
          {checking && <span className="ml-2 font-normal text-text-faint">rechecking…</span>}
        </p>
      </div>

      {[...blocks, ...warns].map((issue, i) => (
        <div
          key={`${issue.code}-${i}`}
          className={`rounded border p-2 text-[11px] font-body ${
            issue.level === "warn" || issue.acknowledged
              ? "border-amber/30 bg-amber/10 text-amber"
              : "border-red/30 bg-red/10 text-red"
          }`}
        >
          <p>{issue.message}</p>
          {issue.ack && (
            <label className="mt-2 flex items-start gap-2 text-text-dim">
              <input
                type="checkbox"
                checked={acks[issue.ack]}
                onChange={(e) => onAck(issue.ack as ReadinessAck, e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber"
              />
              <span>{ACK_LABELS[issue.ack]}</span>
            </label>
          )}
        </div>
      ))}

      <p className="text-[11px] font-body text-text-dim">
        <span className="font-semibold text-green-primary">{readiness.recipients}</span> recipient
        {readiness.recipients === 1 ? "" : "s"} will be queued for the results email (counted by
        the server, the same way publishing queues them).
      </p>

      {readiness.cards.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[10px] font-body uppercase tracking-wider text-text-faint">
            What each card and certificate will print ({readiness.cards.length})
          </summary>
          <div className="mt-2 overflow-x-auto rounded border border-border-default">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Team", "Project", "Track", "Title", "Judges", "Headline"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {readiness.cards.map((c) => (
                  <tr key={c.teamId}>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">
                      {c.teamName} <span className="text-text-faint">({c.teamId})</span>
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">{c.projectName}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{c.track}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">
                      {c.title}
                      {c.overallRank !== null ? ` · #${c.overallRank}` : ""}
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{c.judgeCount ?? "-"}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">{c.headlines.join(" / ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}

function PublishPanel({
  cohort,
  onAnnouncementChange,
}: {
  cohort: string
  /** Lifted so `PreviewEmailPanel` can preview exactly this selection. */
  onAnnouncementChange: (selection: AnnouncementSelection) => void
}) {
  const [judging, setJudging] = useState<JudgingData | null>(null)
  const [tracks, setTracks] = useState<EventTrack[]>([])
  const [publishStatus, setPublishStatus] = useState<PublishStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selection, setSelection] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })

  const [confirmText, setConfirmText] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  // Off by default: publishing a team nobody judged is a deliberate choice,
  // never something an organiser drifts into by not reading the warning.
  const [allowUnscored, setAllowUnscored] = useState(false)
  // Each readiness block an organiser chooses to publish through. Off by
  // default for the same reason as `allowUnscored`.
  const [acks, setAcks] = useState<Record<ReadinessAck, boolean>>({
    confirmNoWinners: false,
    acknowledgeUnderJudged: false,
    acknowledgeTies: false,
  })
  const [readiness, setReadiness] = useState<ReadinessView | null>(null)
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [judgingData, status, eventTracks] = await Promise.all([
        apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`),
        apiGet<PublishStatus>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        loadEventTracks(cohort),
      ])
      setJudging(judgingData)
      setPublishStatus(status)
      setTracks(eventTracks)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load results")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const submittedTeams = useMemo(
    () => judging?.teams.filter((t) => t.submission !== null) ?? [],
    [judging]
  )
  const scoredTeamIds = useMemo(
    () => new Set(judging?.standings.map((s) => s.teamId) ?? []),
    [judging]
  )
  const unscoredSubmitted = useMemo(
    () => submittedTeams.filter((t) => !scoredTeamIds.has(t.teamId)),
    [submittedTeams, scoredTeamIds]
  )
  // Only a team the panel actually scored can sensibly be announced as a winner.
  const eligibleWinners = useMemo(
    () => submittedTeams.filter((t) => scoredTeamIds.has(t.teamId)),
    [submittedTeams, scoredTeamIds]
  )
  const announcedTeamIds = selection.announcedTeamIds

  // The server's dry run: every pre-publish check, the card text and the
  // recipient count. Rerun (debounced) whenever anything that changes the
  // outcome changes. The recipient count used to be estimated here and
  // printed beside a hard-coded "93"; it now comes only from the server.
  const finalRunId = judging?.finalRunId ?? null
  useEffect(() => {
    if (!finalRunId || publishStatus?.published) return
    let cancelled = false
    setChecking(true)
    const timer = setTimeout(async () => {
      try {
        const result = await apiSend<{ readiness: ReadinessView }>(
          "/api/admin/impact-lab/results/publish",
          "POST",
          {
            cohort,
            dryRun: true,
            announcedTeamIds: selection.announcedTeamIds,
            announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
            announcementMode: selection.mode,
            confirmPodium: selection.confirmPodium,
            allowUnscored,
            ...acks,
          }
        )
        if (!cancelled) {
          setReadiness(result.readiness)
          setCheckError(null)
        }
      } catch (e) {
        if (!cancelled) setCheckError(e instanceof Error ? e.message : "Check failed")
      } finally {
        if (!cancelled) setChecking(false)
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [cohort, finalRunId, publishStatus?.published, selection, allowUnscored, acks])

  function handleSelectionChange(next: AnnouncementSelection) {
    setSelection(next)
    onAnnouncementChange(next)
  }

  const preview = useMemo(() => {
    if (!judging) return null
    const teamsMeta = new Map<string, { projectName: string; track: string }>()
    for (const t of submittedTeams) {
      if (!t.submission) continue
      // The track comes from the server, resolved from how the matcher
      // partitioned the team. Parsing the team name here put every team in
      // "Unassigned" and previewed a single track winner for the whole event.
      teamsMeta.set(t.teamId, { projectName: t.submission.projectName, track: t.track })
    }
    const input: ResultsInput = {
      ...EMPTY_RESULTS_INPUT_EXTRAS,
      announcementMode: selection.mode,
      announcedTeamIds,
      announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
      standings: judging.standings,
      teams: teamsMeta,
    }
    const ranking = buildRanking(input)
    // Same union `buildSnapshot` itself uses for champion mode (champion +
    // announced track winners) — see `results.ts`'s own comment on this
    // exact line. Podium/tracks mode pass just `announcedTeamIds`, unchanged.
    const trackWinnerAnnounced =
      selection.mode === "champion"
        ? new Set([...announcedTeamIds, ...selection.announcedTrackWinnerIds])
        : new Set(announcedTeamIds)
    return {
      overall:
        selection.mode === "tracks"
          ? []
          : toPublicRanking(ranking.slice(0, announcedTeamIds.length)),
      trackWinners: buildTrackWinners(ranking, trackWinnerAnnounced),
      ranking: toPublicRanking(ranking),
    }
  }, [judging, submittedTeams, announcedTeamIds, selection.mode, selection.announcedTrackWinnerIds])

  async function publish() {
    setPublishing(true)
    setPublishError(null)
    try {
      const result = await apiSend<PublishResponse>(
        "/api/admin/impact-lab/results/publish",
        "POST",
        {
          cohort,
          announcedTeamIds,
          announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
          announcementMode: selection.mode,
          confirmPodium: selection.confirmPodium,
          confirm: confirmText,
          allowUnscored,
          ...acks,
        }
      )
      setPublishStatus({ published: true, publishedAt: result.publishedAt, recipients: result.recipients })
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : "Could not publish results.")
    } finally {
      setPublishing(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError || !judging) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError ?? "No data"}
      </div>
    )
  }

  if (!judging.finalRunId) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        No final run to publish yet — mark a run final to start judging.
      </p>
    )
  }

  if (publishStatus?.published) {
    return (
      <div className="space-y-4">
        <h2 className="text-sm font-body font-semibold text-text-primary">Publish results</h2>
        <div className="flex items-start gap-3 rounded-lg border border-green-primary/30 bg-green-primary/10 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-primary" />
          <div>
            <p className="text-[12px] font-body font-semibold text-green-primary">
              Results published
              {publishStatus.publishedAt &&
                ` on ${new Date(publishStatus.publishedAt).toLocaleString()}`}
            </p>
            <p className="mt-1 text-[11px] font-body text-text-dim">
              {publishStatus.recipients} recipient{publishStatus.recipients === 1 ? "" : "s"}{" "}
              queued for the results email. Announced the wrong winners? Use the correction
              panel below the send section — it never sends a second email.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const unscoredNames = unscoredSubmitted
    .map((t) => t.submission?.projectName ?? t.teamName)
    .join(", ")

  const disabledReason =
    unscoredSubmitted.length > 0 && !allowUnscored
      ? `Every submitted team needs a score first: ${unscoredNames}`
      : !readiness || checking
        ? "Waiting for the pre-publish checks."
        : !readiness.ready
          ? "Fix or acknowledge the pre-publish checks above."
          : confirmText !== "PUBLISH"
            ? 'Type PUBLISH to confirm.'
            : null

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-body font-semibold text-text-primary">Publish results</h2>
          <p className="mt-1 text-[11px] font-body text-text-dim">
            A one-way door. This closes submissions and judging, freezes the result, and
            queues one email per recipient. It cannot be undone or run twice.
          </p>
        </div>
        {/* Scoring a team happens in the section above, whose own fetch this
            panel does not share — refresh after scoring the last team rather
            than reloading the page. */}
        <button
          type="button"
          onClick={() => void load()}
          className="shrink-0 rounded border border-border-default bg-bg-elevated px-3 py-1.5 text-[10px] font-body uppercase tracking-wider text-text-dim hover:bg-bg-elevated"
        >
          Refresh
        </button>
      </div>

      {unscoredSubmitted.length > 0 && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded border p-3 text-[11px] font-body ${
            allowUnscored
              ? "border-amber/30 bg-amber/10 text-amber"
              : "border-red/30 bg-red/10 text-red"
          }`}
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {allowUnscored
              ? `${unscoredSubmitted.length} submitted team${
                  unscoredSubmitted.length === 1 ? "" : "s"
                } will be published as participants with no rank and no results email: ${unscoredNames}`
              : `Every submitted team needs a score first: ${unscoredNames}`}
          </span>
        </div>
      )}

      {unscoredSubmitted.length > 0 && (
        <label className="flex items-start gap-2 text-[11px] font-body text-text-dim">
          <input
            type="checkbox"
            checked={allowUnscored}
            onChange={(e) => setAllowUnscored(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber"
          />
          <span>
            Publish with unscored teams as participants ({unscoredSubmitted.length}{" "}
            team{unscoredSubmitted.length === 1 ? "" : "s"}). They are left out of the
            ranking and every winner list, and their members see &ldquo;not scored in the
            finals&rdquo; on their own card instead of nothing.
          </span>
        </label>
      )}

      <AnnouncementSelector
        eligibleTeams={eligibleWinners}
        tracks={tracks}
        onChange={handleSelectionChange}
      />

      {preview && (
        <div className="space-y-4 rounded-lg border border-border-default bg-bg-secondary p-4">
          <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
            Preview — exactly what participants will see, by position only
          </p>

          {preview.overall.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber" />
              {preview.overall.map((row) => (
                <span
                  key={row.teamId}
                  className="rounded border border-amber/30 bg-amber/10 px-2 py-1 text-[11px] font-body text-amber"
                >
                  #{row.rank} {row.projectName}
                </span>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {preview.trackWinners.map((w) => (
              <div key={w.track} className="rounded border border-border-default bg-bg-card p-2">
                <p className="truncate text-[9px] font-body uppercase tracking-wider text-text-faint">
                  {w.track}
                </p>
                <p className="truncate text-[11px] font-body text-text-primary">{w.projectName}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded border border-border-default">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Position", "Project", "Track"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {preview.ranking.map((row) => (
                  <tr key={row.teamId}>
                    <td className="px-3 py-2 text-[11px] font-body text-text-faint">{row.rank}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">
                      {row.projectName}
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{row.track}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      )}

      <ReadinessPanel
        readiness={readiness}
        checking={checking}
        error={checkError}
        acks={acks}
        onAck={(ack, value) => setAcks((prev) => ({ ...prev, [ack]: value }))}
      />

      <AnnouncementHeadlines
        cohort={cohort}
        mode={selection.mode}
        announcedTeamIds={announcedTeamIds}
        announcedTrackWinnerIds={selection.announcedTrackWinnerIds}
      />

      <label className="block max-w-xs">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          Type PUBLISH to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="PUBLISH"
          className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body uppercase text-text-primary focus:border-red focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void publish()}
          disabled={disabledReason !== null || publishing}
          className="flex items-center gap-2 rounded border border-red/40 bg-red/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-red transition-colors hover:bg-red/20 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {publishing ? "Publishing…" : "Publish results"}
        </button>
        {disabledReason && (
          <span className="text-[11px] font-body text-text-dim">{disabledReason}</span>
        )}
        {publishError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {publishError}
          </span>
        )}
      </div>
    </div>
  )
}

// ─── Correct a published result ────────────────────────────────────────────

/** What `/results/correct`'s GET returns for one side of the current-vs-proposed comparison. */
interface AnnouncementView {
  announcementMode: "podium" | "tracks" | "champion"
  overall: { rank: number; teamId: string; projectName: string }[]
  trackWinners: { track: string; teamId: string; projectName: string; basis: string }[]
}

function announcementSummary(view: AnnouncementView, nameById: Map<string, string>): {
  label: string
  lines: string[]
} {
  if (view.announcementMode === "tracks") {
    return {
      label: "One winner per track",
      lines: view.trackWinners.map((w) => `${w.track}: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
    }
  }
  if (view.announcementMode === "champion") {
    return {
      label: "Champion + track winners",
      lines: [
        ...view.overall.map((w) => `Champion: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
        ...view.trackWinners.map((w) => `${w.track}: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
      ],
    }
  }
  return {
    label: "Overall podium",
    lines: view.overall.map((w) => `#${w.rank} ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
  }
}

/**
 * Section: correct an already-published result. Visible only once
 * `publish/route.ts` has actually published a run — a run with nothing
 * published has nothing to correct, and `correct/route.ts` itself refuses
 * with `NOT_PUBLISHED` for the same reason.
 *
 * Deliberately built on the same `AnnouncementSelector` `PublishPanel` uses —
 * a correction is "pick the right winners again", not a different kind of
 * decision, and two separate pickers is exactly how a publish screen and a
 * correction screen could quietly disagree about what "tracks mode" means.
 *
 * States plainly, on screen and every time: this rewrites the results pages
 * and share cards, and sends no email. The 85 emails already sent for the
 * wrong announcement stay sent — nobody gets a second one.
 */
function CorrectionPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [judging, setJudging] = useState<JudgingData | null>(null)
  const [tracks, setTracks] = useState<EventTrack[]>([])
  const [current, setCurrent] = useState<AnnouncementView | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selection, setSelection] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })
  const [proposed, setProposed] = useState<AnnouncementView | null>(null)

  const [confirmText, setConfirmText] = useState("")
  const [correcting, setCorrecting] = useState(false)
  const [correctError, setCorrectError] = useState<string | null>(null)
  const [correctedAt, setCorrectedAt] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [status, judgingData, eventTracks] = await Promise.all([
        apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`),
        loadEventTracks(cohort),
      ])
      setPublished(status.published)
      setJudging(judgingData)
      setTracks(eventTracks)
      if (status.published) {
        const view = await apiGet<{ current: AnnouncementView; proposed: AnnouncementView | null }>(
          `/api/admin/impact-lab/results/correct?cohort=${cohort}`
        )
        setCurrent(view.current)
      } else {
        setCurrent(null)
      }
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load the published result")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const nameById = useMemo(
    () => new Map((judging?.teams ?? []).map((t) => [t.teamId, teamOptionLabel(t)])),
    [judging]
  )
  const eligibleWinners = useMemo(() => {
    if (!judging) return []
    const scoredTeamIds = new Set(judging.standings.map((s) => s.teamId))
    return judging.teams.filter((t) => t.submission !== null && scoredTeamIds.has(t.teamId))
  }, [judging])

  // The proposed preview comes from the server (same `buildSnapshot` path
  // `correct/route.ts`'s POST commits with) rather than being computed again
  // here — one function decides what an announcement produces, not two.
  useEffect(() => {
    let cancelled = false
    async function loadProposal() {
      if (selection.announcedTeamIds.length === 0) {
        setProposed(null)
        return
      }
      try {
        const data = await apiGet<{ current: AnnouncementView; proposed: AnnouncementView | null }>(
          `/api/admin/impact-lab/results/correct?cohort=${cohort}` +
            `&announcedTeamIds=${encodeURIComponent(selection.announcedTeamIds.join(","))}` +
            `&announcementMode=${selection.mode}` +
            (selection.mode === "champion"
              ? `&announcedTrackWinnerIds=${encodeURIComponent(selection.announcedTrackWinnerIds.join(","))}`
              : "")
        )
        if (!cancelled) setProposed(data.proposed)
      } catch {
        if (!cancelled) setProposed(null)
      }
    }
    void loadProposal()
    return () => {
      cancelled = true
    }
  }, [cohort, selection.mode, selection.announcedTeamIds, selection.announcedTrackWinnerIds])

  async function correct() {
    setCorrecting(true)
    setCorrectError(null)
    try {
      const result = await apiSend<{ publishedAt: string }>(
        "/api/admin/impact-lab/results/correct",
        "POST",
        {
          cohort,
          announcedTeamIds: selection.announcedTeamIds,
          announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
          announcementMode: selection.mode,
          confirmPodium: selection.confirmPodium,
          confirm: confirmText,
        }
      )
      setCorrectedAt(result.publishedAt)
      setConfirmText("")
      await load()
    } catch (e) {
      setCorrectError(e instanceof Error ? e.message : "Could not correct results.")
    } finally {
      setCorrecting(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError}
      </div>
    )
  }

  // Nothing to correct until something has actually been published.
  if (!published || !current) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        Publish results above to unlock corrections.
      </p>
    )
  }

  const disabledReason =
    selection.announcedTeamIds.length === 0
      ? "Pick at least one announced winner."
      : confirmText !== "CORRECT"
        ? "Type CORRECT to confirm."
        : null

  const currentSummary = announcementSummary(current, nameById)
  const proposedSummary = proposed ? announcementSummary(proposed, nameById) : null

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">
          Correct a published result
        </h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          Rewrites the results pages and share cards to say what the panel actually announced.
          It sends no email — the recipients already sent keep their mail exactly as it was,
          and nobody receives a second one. Use this only to fix a wrong announcement, not to
          re-run publish.
        </p>
      </div>

      <div className="rounded border border-border-default bg-bg-secondary p-3">
        <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          Currently announced — {currentSummary.label}
        </p>
        <ul className="mt-1 space-y-0.5">
          {currentSummary.lines.length === 0 ? (
            <li className="text-[11px] font-body text-text-faint">Nothing announced (score order only).</li>
          ) : (
            currentSummary.lines.map((line) => (
              <li key={line} className="text-[11px] font-body text-text-primary">
                {line}
              </li>
            ))
          )}
        </ul>
      </div>

      <AnnouncementSelector eligibleTeams={eligibleWinners} tracks={tracks} onChange={setSelection} />

      {proposedSummary && (
        <div className="rounded border border-amber/30 bg-amber/10 p-3">
          <p className="text-[10px] font-body uppercase tracking-wider text-amber">
            Proposed — {proposedSummary.label}
          </p>
          <ul className="mt-1 space-y-0.5">
            {proposedSummary.lines.map((line) => (
              <li key={line} className="text-[11px] font-body text-text-primary">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}

      <AnnouncementHeadlines
        cohort={cohort}
        mode={selection.mode}
        announcedTeamIds={selection.announcedTeamIds}
        announcedTrackWinnerIds={selection.announcedTrackWinnerIds}
      />

      <label className="block max-w-xs">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          Type CORRECT to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="CORRECT"
          className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body uppercase text-text-primary focus:border-amber focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void correct()}
          disabled={disabledReason !== null || correcting}
          className="flex items-center gap-2 rounded border border-amber/40 bg-amber/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-amber transition-colors hover:bg-amber/20 disabled:opacity-40"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {correcting ? "Correcting…" : "Correct results"}
        </button>
        {disabledReason && (
          <span className="text-[11px] font-body text-text-dim">{disabledReason}</span>
        )}
        {correctError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {correctError}
          </span>
        )}
        {correctedAt && !correctError && (
          <span className="text-[11px] font-body text-green-primary">
            Corrected — results pages and share cards now reflect this. No email was sent.
          </span>
        )}
      </div>
    </div>
  )
}

// ─── Team reviews ───────────────────────────────────────────────────────────

interface ReviewJudgeNote {
  judgeName: string
  text: string
}

interface ReviewRecord {
  text: string
  generatedBy: string
  editedAt: string | null
  approvedAt: string | null
  updatedAt: string
}

interface ReviewTeam {
  teamId: string
  teamName: string
  projectName: string
  track: string
  judgeNotes: ReviewJudgeNote[]
  review: ReviewRecord | null
}

interface ReviewTeamState {
  /** Local edit of the review text; null = not touched, show the server's. */
  draftText: string | null
  busy: "generate" | "save" | "approve" | null
  /** Set after a 409 REVIEW_PROTECTED — the next generate press sends force. */
  confirmRegenerate: boolean
  error: string | null
}

function emptyReviewState(): ReviewTeamState {
  return { draftText: null, busy: null, confirmRegenerate: false, error: null }
}

interface GenerateBatchResult {
  generated: number
  remaining: number
  failed?: string[]
}

/**
 * Section: the written review every team receives.
 *
 * A judging panel returns scores and, as a rule, little written feedback —
 * so a team that built through the night would otherwise get a handful of
 * numbers and silence. This section drafts a substantive review per team
 * (signed "Claude Community Kenya" — never attributed to a judge), and gives
 * the organiser the pen: read each one, edit any of it, approve. Nothing
 * reaches a participant until it is approved, and a draft the organiser has
 * edited is never regenerated over without an explicit second confirmation.
 *
 * Any notes a judge did write are shown read-only beside the review — they
 * publish as quotes under the judge's name, and the review is written to sit
 * alongside them, so the organiser should see both together.
 *
 * With a full cohort this is a long list, so each team is a collapsible
 * card: a one-line header (name, table, status, excerpt) that opens to the
 * full editor. Open state is local, keyed by team id so it survives the
 * reloads that Save / Approve / Generate trigger, and never index-based.
 */
function ReviewsSection({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<ReviewTeam[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [states, setStates] = useState<Record<string, ReviewTeamState>>({})
  const [generatingAll, setGeneratingAll] = useState(false)
  const [generateAllStatus, setGenerateAllStatus] = useState<string | null>(null)
  /** Team ids whose card is expanded. Everything starts collapsed. */
  const [openIds, setOpenIds] = useState<OpenSet>(() => new Set())

  const load = useCallback(async () => {
    try {
      const data = await apiGet<{ teams: ReviewTeam[] }>(
        `/api/admin/impact-lab/reviews?cohort=${cohort}`
      )
      setTeams(data.teams)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load reviews")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const stateFor = useCallback(
    (teamId: string): ReviewTeamState => states[teamId] ?? emptyReviewState(),
    [states]
  )

  const patch = useCallback((teamId: string, next: Partial<ReviewTeamState>) => {
    setStates((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] ?? emptyReviewState()), ...next },
    }))
  }, [])

  const counts = useMemo(() => {
    const total = teams?.length ?? 0
    const drafted = teams?.filter((t) => t.review !== null).length ?? 0
    const approved = teams?.filter((t) => t.review?.approvedAt).length ?? 0
    return { total, drafted, approved }
  }, [teams])

  /** Teams whose local edit differs from the server's text — never bulk-collapsed. */
  const dirtyIds = useMemo(
    () =>
      (teams ?? [])
        .filter((t) => {
          const draft = states[t.teamId]?.draftText ?? null
          return draft !== null && draft !== (t.review?.text ?? "")
        })
        .map((t) => t.teamId),
    [teams, states]
  )

  const allIds = useMemo(() => (teams ?? []).map((t) => t.teamId), [teams])
  const openCount = allIds.filter((id) => openIds.has(id)).length
  const allOpen = allIds.length > 0 && openCount === allIds.length
  /** Open cards a bulk collapse would actually close — dirty ones are exempt. */
  const collapsibleCount = allIds.filter((id) => openIds.has(id) && !dirtyIds.includes(id)).length

  const toggleCard = useCallback((teamId: string) => {
    setOpenIds((prev) => toggleOpen(prev, teamId))
  }, [])

  /**
   * Fill every gap: the server drafts a few teams per call and reports how
   * many are left, so this loops until nothing remains — and stops when a
   * call makes no progress, so one persistently failing team cannot spin
   * this forever. Existing drafts (edited or not) are never overwritten.
   */
  async function generateAll() {
    setGeneratingAll(true)
    setGenerateAllStatus(null)
    try {
      let total = 0
      for (;;) {
        const result = await apiSend<GenerateBatchResult>(
          `/api/admin/impact-lab/reviews?cohort=${cohort}`,
          "POST",
          { action: "generate" }
        )
        total += result.generated
        setGenerateAllStatus(
          `Generated ${total} so far — ${result.remaining} remaining…`
        )
        await load()
        if (result.remaining === 0 || result.generated === 0) {
          setGenerateAllStatus(
            result.remaining === 0
              ? `Done — ${total} draft${total === 1 ? "" : "s"} generated. Read and edit each one below, then approve.`
              : `Generated ${total}; ${result.remaining} could not be drafted right now (${(result.failed ?? []).join(", ") || "try again"}). You can retry or write them by hand.`
          )
          break
        }
      }
    } catch (e) {
      setGenerateAllStatus(null)
      setLoadError(e instanceof Error ? e.message : "Generation failed.")
    } finally {
      setGeneratingAll(false)
    }
  }

  async function generateOne(teamId: string, force: boolean) {
    patch(teamId, { busy: "generate", error: null })
    try {
      await apiSend(`/api/admin/impact-lab/reviews?cohort=${cohort}`, "POST", {
        action: "generate",
        teamId,
        ...(force ? { force: true } : {}),
      })
      patch(teamId, { busy: null, draftText: null, confirmRegenerate: false })
      await load()
    } catch (e) {
      const message = e instanceof Error ? e.message : "Could not generate."
      // The protected-review refusal: arm the confirm step instead of erroring.
      const isProtected = message.includes("edited or approved")
      patch(teamId, {
        busy: null,
        confirmRegenerate: isProtected,
        error: isProtected ? null : message,
      })
    }
  }

  async function save(teamId: string) {
    const state = stateFor(teamId)
    if (state.draftText === null) return
    patch(teamId, { busy: "save", error: null })
    try {
      await apiSend(`/api/admin/impact-lab/reviews?cohort=${cohort}`, "POST", {
        action: "save",
        teamId,
        text: state.draftText,
      })
      patch(teamId, { busy: null, draftText: null })
      await load()
    } catch (e) {
      patch(teamId, {
        busy: null,
        error: e instanceof Error ? e.message : "That did not save.",
      })
    }
  }

  async function setApproval(teamId: string, approve: boolean) {
    patch(teamId, { busy: "approve", error: null })
    try {
      await apiSend(`/api/admin/impact-lab/reviews?cohort=${cohort}`, "POST", {
        action: approve ? "approve" : "unapprove",
        teamId,
      })
      patch(teamId, { busy: null })
      await load()
    } catch (e) {
      patch(teamId, {
        busy: null,
        error: e instanceof Error ? e.message : "Could not update approval.",
      })
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError && !teams) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">Team reviews</h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          A written review for every team, signed Claude Community Kenya. The panel returns
          scores and little written feedback, so Claude drafts a review from each team&apos;s
          own submission; you read, edit, and approve. Only approved reviews reach the
          dashboard, the results email, and the exports.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void generateAll()}
          disabled={generatingAll || (teams?.length ?? 0) === 0}
          className="flex items-center gap-2 rounded border border-cyan/30 bg-cyan/10 px-3 py-2 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {generatingAll ? "Generating…" : "Generate missing drafts"}
        </button>
        <span className="text-[11px] font-body text-text-dim">
          {counts.drafted}/{counts.total} drafted ·{" "}
          <span className={counts.approved === counts.total && counts.total > 0 ? "text-green-primary" : ""}>
            {counts.approved}/{counts.total} approved
          </span>
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpenIds(expandAll(allIds))}
            disabled={allOpen || allIds.length === 0}
            className="flex items-center gap-1.5 rounded px-2 py-1 text-[10px] font-body uppercase tracking-wider text-text-dim transition-colors hover:text-green-primary disabled:opacity-40 disabled:hover:text-text-dim"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden />
            Expand all
          </button>
          <span className="h-3 w-px bg-bg-elevated" aria-hidden />
          <button
            type="button"
            onClick={() => setOpenIds(collapseAll(dirtyIds))}
            disabled={collapsibleCount === 0}
            title={dirtyIds.length > 0 ? "Cards with unsaved edits stay open." : undefined}
            className="flex items-center gap-1.5 rounded px-2 py-1 text-[10px] font-body uppercase tracking-wider text-text-dim transition-colors hover:text-green-primary disabled:opacity-40 disabled:hover:text-text-dim"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden />
            Collapse all
          </button>
        </div>
      </div>

      {generateAllStatus && (
        <div
          role="status"
          className="rounded border border-cyan/30 bg-cyan/10 p-3 text-[11px] font-body text-cyan"
        >
          {generateAllStatus}
        </div>
      )}

      {loadError && (
        <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
          {loadError}
        </div>
      )}

      {(teams ?? []).length === 0 ? (
        <p className="p-8 text-center text-sm font-body text-text-faint">
          No submitted teams yet — reviews are written about submissions.
        </p>
      ) : (
        <div className="space-y-2">
          {(teams ?? []).map((team) => (
            <ReviewCard
              key={team.teamId}
              team={team}
              state={stateFor(team.teamId)}
              open={openIds.has(team.teamId)}
              generatingAll={generatingAll}
              onToggle={() => toggleCard(team.teamId)}
              onEdit={(value) => patch(team.teamId, { draftText: value })}
              onGenerate={(force) => void generateOne(team.teamId, force)}
              onSave={() => void save(team.teamId)}
              onApprove={(approve) => void setApproval(team.teamId, approve)}
            />
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 text-[11px] font-body text-text-dim">
        <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" aria-hidden />
        <span>
          Reviews publish signed &ldquo;Claude Community Kenya&rdquo; with a line saying the
          community wrote them — never as a judge&apos;s words. A judge&apos;s own notes publish
          separately, quoted under the judge&apos;s name, exactly as they wrote them (spelling
          fixed).
        </span>
      </p>
    </div>
  )
}

interface ReviewCardProps {
  team: ReviewTeam
  state: ReviewTeamState
  open: boolean
  /** A bulk generate is running — per-card generate is paused meanwhile. */
  generatingAll: boolean
  onToggle: () => void
  onEdit: (text: string) => void
  onGenerate: (force: boolean) => void
  onSave: () => void
  onApprove: (approve: boolean) => void
}

/**
 * The Claude-orange rule along a card's top edge: a hairline that fades to
 * nothing at both ends, brighter with a soft glow while the card is open.
 * Sits exactly on the card's border so it reads as the divider between
 * cards rather than a second line. Decorative only.
 */
function ReviewDivider({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-x-3 -top-px h-px bg-[linear-gradient(90deg,transparent,#D97757_22%,#D97757_78%,transparent)] transition-[opacity,box-shadow] duration-300 motion-reduce:transition-none",
        active ? "opacity-100 shadow-[0_0_12px_1px_rgba(217,119,87,0.45)]" : "opacity-45"
      )}
    />
  )
}

/**
 * One team's review as a collapsible card.
 *
 * The header is a single button (project name, table + track, a one-line
 * excerpt, status) so the whole row is the toggle and keyboard users get
 * aria-expanded for free. The body animates open on grid-template-rows —
 * no measuring, no jank — and is `inert` while closed so a hidden textarea
 * can never receive focus or a Tab stop. All review actions (generate,
 * save, approve) are the parent's; this component only renders and reports.
 */
function ReviewCard({
  team,
  state,
  open,
  generatingAll,
  onToggle,
  onEdit,
  onGenerate,
  onSave,
  onApprove,
}: ReviewCardProps) {
  const serverText = team.review?.text ?? ""
  const text = state.draftText ?? serverText
  const dirty = state.draftText !== null && state.draftText !== serverText
  const approved = Boolean(team.review?.approvedAt)
  const edited = Boolean(team.review?.editedAt)
  const excerpt = reviewExcerpt(text)
  const bodyId = `review-${team.teamId}`
  const headingId = `review-${team.teamId}-heading`

  return (
    <div
      className={cn(
        "relative rounded-lg border bg-bg-secondary transition-[border-color,box-shadow] duration-300 motion-reduce:transition-none",
        open
          ? "border-green-primary/30 shadow-[0_0_36px_-14px_rgba(217,119,87,0.55)]"
          : "border-border-default hover:border-border-hover"
      )}
    >
      <ReviewDivider active={open} />

      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={bodyId}
        className={cn(
          "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-t-lg px-4 py-3 text-left md:grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)_auto]",
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-green-primary/60",
          open && "bg-[linear-gradient(180deg,rgba(217,119,87,0.06),transparent_85%)]"
        )}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-300 motion-reduce:transition-none",
            open ? "rotate-90 text-green-primary" : "text-text-faint"
          )}
        />
        <span className="min-w-0">
          <span
            id={headingId}
            className="block truncate text-[12px] font-body font-semibold text-text-primary"
          >
            {team.projectName}
          </span>
          <span className="block truncate text-[11px] font-body text-text-dim">{team.teamName}</span>
        </span>
        <span
          aria-hidden={open}
          className={cn(
            "hidden min-w-0 truncate text-[11px] font-body transition-opacity duration-200 motion-reduce:transition-none md:block",
            excerpt ? "text-text-dim" : "text-text-faint",
            open ? "opacity-0" : "opacity-100"
          )}
        >
          {excerpt || "No draft yet"}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {dirty && (
            <span className="rounded border border-amber/40 bg-amber/10 px-2 py-1 text-[10px] font-body uppercase tracking-wider text-amber">
              Unsaved
            </span>
          )}
          <span
            className={
              approved
                ? "rounded border border-green-primary/40 bg-green-primary/10 px-2 py-1 text-[10px] font-body uppercase tracking-wider text-green-primary"
                : team.review
                  ? "rounded border border-amber/40 bg-amber/10 px-2 py-1 text-[10px] font-body uppercase tracking-wider text-amber"
                  : "rounded border border-border-default bg-bg-card px-2 py-1 text-[10px] font-body uppercase tracking-wider text-text-faint"
            }
          >
            {approved ? "Approved" : team.review ? (edited ? "Edited draft" : "Draft") : "No review"}
          </span>
        </span>
      </button>

      <div
        id={bodyId}
        role="region"
        aria-labelledby={headingId}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="space-y-3 px-4 pb-4 pt-1">
            {team.judgeNotes.map((note) => (
              <div
                key={`${note.judgeName}-${note.text.slice(0, 24)}`}
                className="rounded border border-amber/30 bg-amber/5 p-3"
              >
                <p className="text-[10px] font-body uppercase tracking-wider text-amber">
                  Judge&apos;s note — {note.judgeName} (publishes as a quote under the judge&apos;s
                  name)
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[11px] font-mono italic text-text-secondary">
                  &ldquo;{note.text}&rdquo;
                </p>
              </div>
            ))}

            {team.review && (
              <p className="text-[10px] font-body text-text-faint">
                Drafted by {team.review.generatedBy}
                {edited ? " · edited by organiser" : ""}
                {" · "}last updated {new Date(team.review.updatedAt).toLocaleString()}
              </p>
            )}

            <textarea
              value={text}
              onChange={(e) => onEdit(e.target.value)}
              rows={9}
              placeholder="No draft yet — generate one, or write the review here yourself."
              aria-label={`Impact Lab review for ${team.projectName}`}
              className="w-full rounded border border-border-default bg-bg-card px-3 py-2 text-[12px] font-body leading-relaxed text-text-primary focus:border-green-primary focus:outline-none"
            />

            {state.confirmRegenerate && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  This review has been edited or approved — your words, not a draft.
                  Regenerating replaces them and clears approval. Press
                  &ldquo;Regenerate anyway&rdquo; only if that is what you want.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onGenerate(state.confirmRegenerate)}
                disabled={state.busy !== null || generatingAll}
                className="flex items-center gap-2 rounded border border-cyan/30 bg-cyan/10 px-3 py-2 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {state.busy === "generate"
                  ? "Generating…"
                  : state.confirmRegenerate
                    ? "Regenerate anyway"
                    : team.review
                      ? "Regenerate"
                      : "Generate draft"}
              </button>
              <button
                type="button"
                onClick={onSave}
                disabled={!dirty || text.trim() === "" || state.busy !== null}
                className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {state.busy === "save" ? "Saving…" : "Save"}
              </button>
              {team.review && (
                <button
                  type="button"
                  onClick={() => onApprove(!approved)}
                  disabled={state.busy !== null || dirty}
                  title={dirty ? "Save your edit first, then approve what you saved." : undefined}
                  className={
                    approved
                      ? "flex items-center gap-2 rounded border border-border-default bg-bg-elevated px-3 py-2 text-[11px] font-body uppercase tracking-wider text-text-dim transition-colors hover:bg-bg-elevated disabled:opacity-40"
                      : "flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-3 py-2 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {state.busy === "approve"
                    ? "Working…"
                    : approved
                      ? "Unapprove"
                      : "Approve"}
                </button>
              )}
              {state.error && (
                <span role="alert" className="text-[11px] font-body text-red">
                  {state.error}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Preview a team's email ─────────────────────────────────────────────────

interface PreviewEmailOption {
  teamId: string
  teamName: string
  projectName: string
}

interface PreviewEmailData {
  html: string
  subject: string
  teamName: string
  projectName: string
  recipientCount: number
  /** Whether this was read off the frozen post-publish snapshot, or computed live. */
  published: boolean
  /**
   * The one-line sentence this team's email actually says — "Runner-up — 3rd
   * overall.", "Winner of the Kilimo track." — read straight off the same
   * `Placement` the email renders from. See `announcementHeadline` on the
   * server for why this exists: Impact Lab 02's wrong podium was caught two
   * days later by reading the PDF, not before the click that sent it.
   */
  headline: string
}

/**
 * Section: preview a team's real results email before any of them go out.
 *
 * Sits between publish and send, in that order on screen, because that is
 * the order it is meant to be used in: check a real email renders correctly,
 * then publish (or, if already published, spot-check before pressing send
 * below).
 *
 * The server route this calls builds the HTML with the exact
 * `impactLabResultsEmail()` template the batch send uses — no second
 * renderer — so what is shown here cannot drift from what actually goes
 * out. It only ever reads; nothing is sent and nothing is written.
 */
function PreviewEmailPanel({
  cohort,
  announcementMode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  announcementMode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  /** Only meaningful in "champion" mode — `[]` in every other mode. */
  announcedTrackWinnerIds: string[]
}) {
  const [teams, setTeams] = useState<PreviewEmailOption[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedTeamId, setSelectedTeamId] = useState("")
  const [preview, setPreview] = useState<PreviewEmailData | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`)
        if (cancelled) return
        const submitted = data.teams
          .filter((t) => t.submission !== null)
          .map((t) => ({
            teamId: t.teamId,
            teamName: t.teamName,
            projectName: t.submission?.projectName ?? t.teamName,
          }))
        setTeams(submitted)
        setLoadError(null)
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Failed to load teams")
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  // Re-render whenever the announced winners OR the announcement mode
  // change: a preview showing a placing (or a podium/tracks/champion shape)
  // the organiser has since altered is worse than no preview.
  useEffect(() => {
    if (selectedTeamId !== "") void loadPreview(selectedTeamId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcedTeamIds.join(","), announcedTrackWinnerIds.join(","), announcementMode])

  async function loadPreview(teamId: string) {
    setSelectedTeamId(teamId)
    setPreview(null)
    setPreviewError(null)
    if (teamId === "") return
    setLoadingPreview(true)
    try {
      const data = await apiGet<PreviewEmailData>(
        // The announced winners are part of what the email says — they decide
        // the overall placing AND which team leads each track. Sending them,
        // together with the announcement mode, means a pre-publish preview
        // renders what publishing would actually produce, rather than the
        // score-only (always-podium) ranking the panel overrode.
        `/api/admin/impact-lab/results/preview-email?cohort=${cohort}&teamId=${encodeURIComponent(teamId)}` +
          `&announcementMode=${announcementMode}` +
          (announcedTeamIds.length > 0
            ? `&announced=${encodeURIComponent(announcedTeamIds.join(","))}`
            : "") +
          (announcementMode === "champion" && announcedTrackWinnerIds.length > 0
            ? `&announcedTrackWinnerIds=${encodeURIComponent(announcedTrackWinnerIds.join(","))}`
            : "")
      )
      setPreview(data)
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not render a preview for that team.")
    } finally {
      setLoadingPreview(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">
          Preview a team&apos;s email
        </h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          Renders the exact email one team will receive — same template, same numbers — so you
          can check it before any of them go out. Nothing on this screen sends mail.
        </p>
      </div>

      {loadError && (
        <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
          {loadError}
        </div>
      )}

      <label className="block max-w-md">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">Team</span>
        <select
          value={selectedTeamId}
          onChange={(e) => void loadPreview(e.target.value)}
          className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
        >
          <option value="">— pick a team —</option>
          {(teams ?? []).map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.teamName} — {t.projectName}
            </option>
          ))}
        </select>
      </label>

      {loadingPreview && (
        <div className="p-8 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
        </div>
      )}

      {previewError && (
        <div
          role="alert"
          className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red"
        >
          {previewError}
        </div>
      )}

      {preview && (
        <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
          {!preview.published && (
            <div
              role="status"
              className="flex items-start gap-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Computed from current data, including the winners selected above;
                publishing will freeze exactly this.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5 shrink-0 text-cyan" />
            <p className="text-[11px] font-body text-text-dim">
              Subject: <span className="text-text-primary">{preview.subject}</span>
            </p>
          </div>
          <p className="text-[11px] font-body text-text-dim">
            <span className="font-semibold text-green-primary">{preview.recipientCount}</span>{" "}
            recipient{preview.recipientCount === 1 ? "" : "s"} on {preview.teamName} —{" "}
            {preview.projectName}
          </p>

          <iframe
            title={`Email preview — ${preview.projectName}`}
            srcDoc={preview.html}
            sandbox=""
            className="h-[640px] w-full rounded border border-border-default bg-bg-primary"
          />
        </div>
      )}
    </div>
  )
}

// ─── Notify ───────────────────────────────────────────────────────────────

interface NotifyCounts {
  queued: number
  sent: number
  failed: number
}

interface NotifyResult {
  sent: number
  failed: number
  remaining: number
}

/**
 * Section: send the results email. Only meaningful once results are
 * published, which it checks independently (the same endpoint PublishPanel
 * checks) rather than sharing PublishPanel's internal state — that keeps this
 * section appendable without touching the two above it.
 *
 * Resumable by construction: "Send next 25" always asks the server for
 * whichever rows are still unsent, never a specific set — see the route's own
 * doc comment for why that means a repeat press (after a partial failure, a
 * timeout, or just clearing the whole cohort in batches) can only ever move
 * `remaining` toward zero, never mail the same person twice.
 */
function NotifyPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [counts, setCounts] = useState<NotifyCounts | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<NotifyResult | null>(null)

  const [testEmail, setTestEmail] = useState("")
  const [testSending, setTestSending] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testError, setTestError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [status, notifyCounts] = await Promise.all([
        apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        apiGet<NotifyCounts>(`/api/admin/impact-lab/results/notify?cohort=${cohort}`),
      ])
      setPublished(status.published)
      setCounts(notifyCounts)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load send status.")
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  async function sendNext() {
    setSending(true)
    setSendError(null)
    try {
      const result = await apiSend<NotifyResult>("/api/admin/impact-lab/results/notify", "POST", {
        cohort,
      })
      setLastResult(result)
      await load()
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Could not send.")
    } finally {
      setSending(false)
    }
  }

  async function sendTest() {
    setTestSending(true)
    setTestError(null)
    setTestResult(null)
    try {
      const result = await apiSend<NotifyResult>("/api/admin/impact-lab/results/notify", "POST", {
        cohort,
        testEmail,
      })
      setTestResult(
        result.sent > 0 ? `Sent to ${testEmail}.` : "Could not send — check the address and try again."
      )
    } catch (e) {
      setTestError(e instanceof Error ? e.message : "Could not send test email.")
    } finally {
      setTestSending(false)
    }
  }

  if (published === null && !loadError) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError}
      </div>
    )
  }

  if (!published) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        Publish results above to unlock the send panel.
      </p>
    )
  }

  const remaining = counts ? counts.queued + counts.failed : 0

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">Send results email</h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          Sends the standalone results email — winners and each team&apos;s own scorecard — to
          every published recipient. Resumable: a repeat press only reaches whoever is still
          unsent.
        </p>
      </div>

      <div
        role="alert"
        className="flex items-start gap-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber"
      >
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Resend allows 100 emails per day. There{" "}
          {counts
            ? `${counts.queued + counts.sent + counts.failed === 1 ? "is" : "are"} ${
                counts.queued + counts.sent + counts.failed
              } recipient${counts.queued + counts.sent + counts.failed === 1 ? "" : "s"}`
            : "are this run's recipients"}
          {counts && counts.queued + counts.sent + counts.failed > 100
            ? " — more than one day's quota, so the send has to run over two days."
            : " — one clean run fits, a repeated run may not."}{" "}
          Test sends below count against that same 100.
        </span>
      </div>

      {counts && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Queued", value: counts.queued, color: "var(--text-dim)" },
            { label: "Sent", value: counts.sent, color: "var(--green-primary)" },
            { label: "Failed", value: counts.failed, color: "var(--red)" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded border border-border-default bg-bg-secondary p-3 text-center"
            >
              <p className="text-lg font-body font-bold" style={{ color: stat.color }}>
                {stat.value}
              </p>
              <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void sendNext()}
          disabled={sending || remaining === 0}
          className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? "Sending…" : "Send next 25"}
        </button>
        {remaining === 0 && counts && (
          <span className="text-[11px] font-body text-green-primary">Everyone has been sent.</span>
        )}
        {lastResult && (
          <span className="text-[11px] font-body text-text-dim">
            Last batch: {lastResult.sent} sent, {lastResult.failed} failed, {lastResult.remaining}{" "}
            remaining.
          </span>
        )}
        {sendError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {sendError}
          </span>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4">
        <label className="block max-w-sm">
          <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
            Send to one address first
          </span>
          <div className="mt-1 flex gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={testSending || testEmail.trim() === ""}
              className="shrink-0 rounded border border-cyan/40 bg-cyan/10 px-3 py-1.5 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
            >
              {testSending ? "Sending…" : "Send test"}
            </button>
          </div>
        </label>
        {testResult && <p className="text-[11px] font-body text-green-primary">{testResult}</p>}
        {testError && (
          <p role="alert" className="text-[11px] font-body text-red">
            {testError}
          </p>
        )}
      </div>
    </div>
  )
}

// ─── Export ───────────────────────────────────────────────────────────────

/**
 * Section: export the complete record — an Excel workbook and a PDF, built
 * on request and streamed to the browser (never written to disk or a
 * bucket; both files carry every participant's name and email).
 *
 * Checks the publish endpoint only to phrase the copy honestly: after
 * publication the exports carry the announced placings alongside the raw
 * score order; before it, there is only score order and the files say so.
 */
/** One line of `export/stream/route.ts`'s newline-delimited JSON body. */
type ExportStreamEvent =
  | { type: "stage"; stage: string; label: string; percent: number }
  | { type: "done"; filename: string; contentType: string; size: number; data: string }
  | { type: "error"; message: string; status: number }

/**
 * Base64 (as the `done` frame carries the file) to raw bytes, for `Blob`.
 * Backed by an explicit `ArrayBuffer` (not the `Uint8Array` constructor's
 * default `ArrayBufferLike`) — `Blob`'s parts type stopped accepting the
 * wider type once the DOM lib started distinguishing it from
 * `SharedArrayBuffer`.
 */
function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * Export progress, one format at a time. `idle` between downloads; `failed`
 * keeps the format so its button (not the other one) shows the error state.
 * `lastEventAt` is what the stall warning below watches — a stage that never
 * changes is not itself a failure (a big cohort's analysis phase can go
 * quiet for several seconds between LLM calls), but a bar that has not moved
 * in a very long time is the exact "waiting there as a fool" this panel
 * exists to end.
 */
type ExportProgressState =
  | { status: "idle" }
  | {
      status: "building"
      format: "xlsx" | "pdf"
      stage: string
      label: string
      percent: number
      startedAt: number
      lastEventAt: number
    }
  | { status: "failed"; format: "xlsx" | "pdf"; message: string }

const STALL_THRESHOLD_MS = 30_000

/**
 * The organiser's own door count (e.g. read off Luma), entered once and
 * stored on the cohort's final run — see `handleSetCheckedIn` in
 * `runs/[id]/route.ts`. Every export then reads it automatically (see
 * `results/export/route.ts`'s `checkedInRecorded` resolution), so a report
 * generated weeks later still carries the right figure without an operator
 * having to remember `?checkedIn=70` in the URL.
 *
 * Two check-in systems ran at once at AI Mashinani 02 (2 Sep 2026) and
 * neither saw everyone in the room — the platform's own self-service
 * check-in only counts someone who tapped its own link, so it undercounts a
 * room where people walk in and start building without opening the site.
 */
function CheckedInField({ cohort }: { cohort: string }) {
  const [runId, setRunId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const judging = await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`)
        if (cancelled) return
        setRunId(judging.finalRunId)
        if (judging.finalRunId) {
          const run = await apiGet<{ checkedInRecorded: number | null }>(
            `/api/admin/impact-lab/runs/${judging.finalRunId}`
          )
          if (!cancelled) {
            setValue(run.checkedInRecorded === null ? "" : String(run.checkedInRecorded))
          }
        }
        setLoadError(null)
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : "Could not load the door count.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  async function save() {
    if (!runId) return
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        checkedInRecorded: value.trim() === "" ? null : Number(value),
      })
      setSaved(true)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save the door count.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="mx-auto h-4 w-4 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError}
      </div>
    )
  }

  if (!runId) {
    return (
      <p className="text-[11px] font-body text-text-faint">
        Mark a run final to record a door count.
      </p>
    )
  }

  return (
    <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4">
      <label htmlFor="checked-in-recorded" className="block">
        <span className="text-[11px] font-body font-semibold text-text-primary">
          Checked in at the door (Luma)
        </span>
        <span className="mt-1 block text-[11px] font-body leading-relaxed text-text-dim">
          The platform&apos;s own self-service check-in under-counts a room where people
          walk in and start building without opening the site — this is the number that
          goes on public artefacts.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="checked-in-recorded"
          type="number"
          min={0}
          step={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setSaved(false)
          }}
          placeholder="e.g. 70"
          className="w-32 rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-3 py-1.5 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && !saveError && (
          <span className="text-[11px] font-body text-green-primary">Saved.</span>
        )}
        {saveError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {saveError}
          </span>
        )}
      </div>
    </div>
  )
}

function ExportPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [state, setState] = useState<ExportProgressState>({ status: "idle" })
  // A tick purely to re-render the elapsed-time and stall-warning display
  // while a build is in flight; the state above already carries every fact,
  // this just forces the clock on screen to move between stage events.
  const [now, setNow] = useState(() => Date.now())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let cancelled = false
    apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`)
      .then((status) => {
        if (!cancelled) setPublished(status.published)
      })
      // The downloads work either way — an unknown status only softens the copy.
      .catch(() => {
        if (!cancelled) setPublished(null)
      })
    return () => {
      cancelled = true
    }
  }, [cohort])

  useEffect(() => {
    if (state.status !== "building") return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [state.status])

  // Cancels an in-flight build if the operator navigates away — the server
  // side finds out via the aborted connection and stops paying for the LLM
  // calls `generateTeamAnalyses` was mid-way through.
  useEffect(() => () => abortRef.current?.abort(), [])

  async function download(format: "xlsx" | "pdf") {
    const startedAt = Date.now()
    setState({ status: "building", format, stage: "loading", label: "Starting…", percent: 0, startedAt, lastEventAt: startedAt })
    setNow(startedAt)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const res = await fetch(
        `/api/admin/impact-lab/results/export/stream?cohort=${cohort}&format=${format}`,
        { signal: controller.signal }
      )
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null)
        throw new Error(
          (body && typeof body.error === "string" && body.error) ||
            `Could not build the ${format === "xlsx" ? "Excel workbook" : "PDF"}.`
        )
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let carry = ""
      let settled = false

      while (!settled) {
        const { value, done } = await reader.read()
        if (done) break
        carry += decoder.decode(value, { stream: true })

        let newlineAt = carry.indexOf("\n")
        while (newlineAt !== -1) {
          const line = carry.slice(0, newlineAt)
          carry = carry.slice(newlineAt + 1)
          newlineAt = carry.indexOf("\n")
          if (line.trim() === "") continue

          const event = JSON.parse(line) as ExportStreamEvent
          if (event.type === "stage") {
            setState((prev) =>
              prev.status === "building"
                ? { ...prev, stage: event.stage, label: event.label, percent: event.percent, lastEventAt: Date.now() }
                : prev
            )
          } else if (event.type === "done") {
            settled = true
            const blob = new Blob([base64ToBytes(event.data)], { type: event.contentType })
            const url = URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = url
            link.download = event.filename
            document.body.appendChild(link)
            link.click()
            link.remove()
            URL.revokeObjectURL(url)
            setState({ status: "idle" })
          } else {
            settled = true
            throw new Error(event.message)
          }
        }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      setState({
        status: "failed",
        format,
        message: e instanceof Error ? e.message : "Could not build that export.",
      })
    } finally {
      abortRef.current = null
    }
  }

  const building = state.status === "building" ? state.format : null

  const exports = [
    {
      format: "xlsx",
      label: "Excel workbook",
      description:
        "Five sheets — Results, Submissions, Judging detail, Participants, Summary. The working record: sortable, filterable, complete.",
      Icon: FileSpreadsheet,
      accentClass: "text-green-primary",
    },
    {
      format: "pdf",
      label: "PDF record",
      description:
        "Cover, winners, full ranking, then a page per team with its submission and every judge's feedback. A4, made for print.",
      Icon: FileText,
      accentClass: "text-cyan",
    },
  ] as const

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">Export the record</h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          The complete results of the event in one file — what every team built, how it was
          judged, and who won. Generated fresh on each download; nothing is stored.
        </p>
      </div>

      <CheckedInField cohort={cohort} />

      <div className="grid gap-3 sm:grid-cols-2">
        {exports.map(({ format, label, description, Icon, accentClass }) => {
          const isBuilding = building === format
          return (
            <button
              key={format}
              type="button"
              onClick={() => void download(format)}
              disabled={building !== null}
              className="group flex items-start gap-3 rounded-lg border border-border-default bg-bg-secondary p-4 text-left transition-colors hover:border-border-hover hover:bg-bg-card disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBuilding ? (
                <Loader2 className={`mt-0.5 h-5 w-5 shrink-0 animate-spin ${accentClass}`} aria-hidden />
              ) : (
                <Icon
                  className={`mt-0.5 h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 ${accentClass}`}
                  aria-hidden
                />
              )}
              <span>
                <span className="block text-[12px] font-body font-semibold text-text-primary">
                  {isBuilding ? `Building ${format === "xlsx" ? "Excel" : "PDF"}…` : label}
                </span>
                <span className="mt-1 block text-[11px] font-body leading-relaxed text-text-dim">
                  {description}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {state.status === "building" && (
        <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4" role="status">
          <div className="flex items-center justify-between gap-3 text-[11px] font-body text-text-primary">
            <span className="truncate">{state.label}</span>
            <span className="shrink-0 text-text-dim">{state.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
            <div
              className="h-full rounded-full bg-cyan transition-[width] duration-300"
              style={{ width: `${state.percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-3 text-[10px] font-body text-text-faint">
            <span>Elapsed {Math.max(0, Math.round((now - state.startedAt) / 1000))}s</span>
            {now - state.lastEventAt > STALL_THRESHOLD_MS && (
              <span className="flex items-center gap-1 text-amber">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                No progress for {Math.round((now - state.lastEventAt) / 1000)}s — may have stalled.
              </span>
            )}
          </div>
        </div>
      )}

      {state.status === "failed" && (
        <p role="alert" className="text-[11px] font-body text-red">
          {state.message}
        </p>
      )}

      <div className="space-y-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber">
        <p>
          {published
            ? "Ranks in both files show the announced placing (the panel's deliberated podium) and the raw score order side by side, each labelled — the two disagree by design."
            : "Results are not published yet, so both files rank by raw score order only, and say so."}
        </p>
        <p>
          Teams no judge reached are marked &quot;scored from written submission&quot; wherever
          their scores appear — they submitted on time and did not miss anything.
        </p>
      </div>

      <p className="flex items-start gap-2 text-[11px] font-body text-text-dim">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red" aria-hidden />
        <span>
          Both files contain every participant&apos;s name and email. Share them deliberately.
        </span>
      </p>
    </div>
  )
}

/**
 * Results tab — organiser-facing surfaces for closing out judging.
 *
 * Starts with the one section this program needs first: the teams the panel
 * never reached. The publish panel follows, then team reviews, then the email
 * preview panel, then the send panel — reviews sit above the preview because
 * the preview renders them, and the preview sits above send deliberately,
 * since it exists to be checked before pressing send; screen order should
 * teach that order of use. Each section is its own component rendered in a
 * simple stack, fetching its own data independently.
 */
export function ResultsTab({ cohort }: { cohort: string }) {
  // The announced selection lives here, not inside PublishPanel, because two
  // panels depend on it: the one that publishes and the one that previews
  // what publishing would send. While this state was private to PublishPanel,
  // the preview had no way to read it and rendered the score-only ranking —
  // so it showed a different champion and different track winners than the
  // email it was supposed to be previewing. Carries `mode` alongside the ids
  // (not just a bare id list) since "who" and "podium or per-track" are the
  // same decision — a preview built from the ids alone, defaulting to
  // podium, is exactly the shape that mislabelled Impact Lab 02's per-track
  // calls as an overall 1-2-3.
  const [announcement, setAnnouncement] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })

  return (
    <div className="space-y-6">
      <AwaitingScoreSection cohort={cohort} />
      <div className="border-t border-border-default pt-6">
        <PublishPanel cohort={cohort} onAnnouncementChange={setAnnouncement} />
      </div>
      <div className="border-t border-border-default pt-6">
        <ReviewsSection cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <PreviewEmailPanel
          cohort={cohort}
          announcementMode={announcement.mode}
          announcedTeamIds={announcement.announcedTeamIds}
          announcedTrackWinnerIds={announcement.announcedTrackWinnerIds}
        />
      </div>
      <div className="border-t border-border-default pt-6">
        <NotifyPanel cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <CorrectionPanel cohort={cohort} />
      </div>
      <div className="border-t border-border-default pt-6">
        <ExportPanel cohort={cohort} />
      </div>
    </div>
  )
}
