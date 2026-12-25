"use client"

/**
 * Teams tab of the Impact Lab admin dashboard: every team of the cohort's
 * final run as a tile, with in-place move / remove / add-person editing.
 * Teams have no table of their own — they live in the run's `result` JSON — so
 * every edit is the run route's existing `move` PATCH (plus one participant
 * POST for brand-new people). Read-only once results are published, mirroring
 * the server's 409.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2, Lock } from "lucide-react"
import { apiGet, apiSend } from "./api"
import type { NewPersonDraft } from "./AddPersonForm"
import { TeamTile, UnassignedTile } from "./TeamTile"
import {
  filterTeams,
  filterUnassigned,
  partialFailureMessage,
  type PersonView,
  type TeamView,
} from "./teamsView"
import type { MatchResult, ParticipantRow, RunSummary } from "./types"

/** Fallback when a legacy run carries no `settingsUsed.maxTeamSize`. */
const DEFAULT_MAX_TEAM_SIZE = 5

interface LoadedState {
  runId: string
  result: MatchResult
  people: Map<string, ParticipantRow>
  published: boolean
}

interface MoveResponse {
  warning?: string
}

/** Fetch the final run (list → detail), its participants and its publish state. */
async function loadState(cohort: string): Promise<LoadedState | null> {
  const q = `?cohort=${encodeURIComponent(cohort)}`
  const runs = await apiGet<RunSummary[]>(`/api/admin/impact-lab/runs${q}`)
  const finalRun = runs.find((r) => r.isFinal)
  if (!finalRun) return null
  const [detail, participants, publish] = await Promise.all([
    apiGet<{ id: string; result: MatchResult }>(`/api/admin/impact-lab/runs/${finalRun.id}`),
    apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants${q}`),
    apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish${q}`),
  ])
  return {
    runId: detail.id,
    result: detail.result,
    people: new Map(participants.map((p) => [p.id, p])),
    published: publish.published,
  }
}

/** Banner styles shared by the error / warning / info strips. */
const BANNER = {
  error: "border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] text-[var(--adm-fail)]",
  warning: "border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] text-[var(--adm-wait)]",
} as const

/** Terminal Noir admin view of the cohort's final-run teams. */
export function TeamsTab({ cohort }: { cohort: string }) {
  const [state, setState] = useState<LoadedState | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [filter, setFilter] = useState("")

  const refresh = useCallback(async () => {
    try {
      setState(await loadState(cohort))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load teams")
    }
  }, [cohort])

  useEffect(() => {
    setLoading(true)
    void refresh().finally(() => setLoading(false))
  }, [refresh])

  /** Run one write with the controls disabled, then re-fetch whatever the outcome. */
  async function withWrite(write: () => Promise<void>): Promise<void> {
    setBusy(true)
    setError(null)
    setWarning(null)
    try {
      await write()
    } finally {
      await refresh()
      setBusy(false)
    }
  }

  async function patchMove(runId: string, participantId: string, toTeamId: string | null) {
    const response = await apiSend<MoveResponse>(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
      move: { participantId, toTeamId },
    })
    if (response.warning) setWarning(response.warning)
  }

  /** Move / place / remove one person. Throws on failure so a form can show it. */
  async function movePerson(participantId: string, toTeamId: string | null) {
    if (!state) return
    try {
      await withWrite(() => patchMove(state.runId, participantId, toTeamId))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to move participant")
      throw e
    }
  }

  /** Create a participant, then place them. A half-success is reported, not thrown. */
  async function createAndPlace(teamId: string, draft: NewPersonDraft) {
    if (!state) return
    const phone = draft.phone.trim()
    const body = {
      fullName: draft.fullName.trim(),
      email: draft.email.trim(),
      primaryRole: draft.primaryRole.trim(),
      ...(phone ? { phone } : {}),
    }
    await withWrite(async () => {
      const created = await apiSend<{ id: string }>(
        `/api/admin/impact-lab/participants?cohort=${encodeURIComponent(cohort)}`,
        "POST",
        body
      )
      try {
        await patchMove(state.runId, created.id, teamId)
      } catch (e) {
        const reason = e instanceof Error ? e.message : "unknown error"
        setError(partialFailureMessage(body.fullName, reason))
      }
    })
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" aria-label="Loading teams" />
      </div>
    )
  }
  if (!state) {
    return (
      <div className="space-y-3">
        {error && <Banner tone="error">{error}</Banner>}
        {!error && (
          <div className="rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
            No final run yet — mark a run as final in the Runs tab to manage its teams here.
          </div>
        )}
      </div>
    )
  }

  return (
    <TeamsBoard
      state={state}
      filter={filter}
      onFilter={setFilter}
      busy={busy}
      error={error}
      warning={warning}
      onMove={movePerson}
      onCreateAndPlace={createAndPlace}
    />
  )
}

function Banner({ tone, children }: { tone: keyof typeof BANNER; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded border p-2 text-[13px] font-mono ${BANNER[tone]}`}
    >
      {children}
    </div>
  )
}

interface TeamsBoardProps {
  state: LoadedState
  filter: string
  onFilter: (value: string) => void
  busy: boolean
  error: string | null
  warning: string | null
  onMove: (participantId: string, toTeamId: string | null) => Promise<void>
  onCreateAndPlace: (teamId: string, draft: NewPersonDraft) => Promise<void>
}

/** Header, banners and the tile grid for a loaded final run. */
function TeamsBoard({ state, filter, onFilter, busy, error, warning, onMove, onCreateAndPlace }: TeamsBoardProps) {
  const { result, people, published } = state
  const teams: TeamView[] = result.teams
  const unassignedIds = result.unassignedIds
  const maxTeamSize = result.settingsUsed?.maxTeamSize ?? DEFAULT_MAX_TEAM_SIZE
  const assignedCount = teams.reduce((sum, t) => sum + t.memberIds.length, 0)

  const peopleView: Map<string, PersonView> = people
  const visibleTeams = useMemo(() => filterTeams(teams, peopleView, filter), [teams, peopleView, filter])
  const visibleUnassigned = useMemo(
    () => filterUnassigned(unassignedIds, peopleView, filter),
    [unassignedIds, peopleView, filter]
  )
  const unassignedPeople = unassignedIds.flatMap((id) => (people.has(id) ? [people.get(id) as PersonView] : []))
  const showUnassigned = filter.trim() === "" || visibleUnassigned.length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] font-mono text-[var(--adm-text-2)]" aria-live="polite">
          <span className="text-[var(--adm-go)]">{teams.length}</span> teams ·{" "}
          <span className="text-[var(--adm-go)]">{assignedCount}</span> assigned ·{" "}
          <span className={unassignedIds.length > 0 ? "text-[var(--adm-wait)]" : "text-[var(--adm-go)]"}>
            {unassignedIds.length}
          </span>{" "}
          unassigned
        </p>
        <div>
          <label htmlFor="teams-filter" className="sr-only">
            Filter teams and people by name
          </label>
          <input
            id="teams-filter"
            type="search"
            value={filter}
            onChange={(e) => onFilter(e.target.value)}
            placeholder="Filter by name…"
            className="adm-input w-56"
          />
        </div>
      </div>

      {published && (
        <div
          role="status"
          className="flex items-center gap-2 rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-wait)]"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Results published — teams are read-only
        </div>
      )}
      {error && <Banner tone="error">{error}</Banner>}
      {warning && <Banner tone="warning">⚠ {warning}</Banner>}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3" aria-busy={busy}>
        {visibleTeams.map(({ team, memberIds }) => (
          <TeamTile
            key={team.id}
            team={team}
            visibleMemberIds={memberIds}
            people={peopleView}
            allTeams={teams}
            unassigned={unassignedPeople}
            maxTeamSize={maxTeamSize}
            readOnly={published}
            disabled={busy}
            onMove={onMove}
            onCreateAndPlace={onCreateAndPlace}
          />
        ))}
        {showUnassigned && (
          <UnassignedTile
            visibleIds={visibleUnassigned}
            people={peopleView}
            allTeams={teams}
            readOnly={published}
            disabled={busy}
            onMove={onMove}
          />
        )}
      </div>
      {filter.trim() !== "" && visibleTeams.length === 0 && visibleUnassigned.length === 0 && (
        <p className="text-center text-[13px] font-mono text-[var(--adm-muted)]">Nobody matches “{filter.trim()}”.</p>
      )}
    </div>
  )
}
