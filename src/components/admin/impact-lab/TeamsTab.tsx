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
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { apiGet, apiSend } from "./api"
import { Loading, Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"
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

/** Admin view of the cohort's final-run teams. */
export function TeamsTab({ cohort }: { cohort: string }) {
  const [state, setState] = useState<LoadedState | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [filter, setFilter] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismiss = useCallback(() => setToast(null), [])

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
      setToast({ tone: "go", text: "Teams updated" })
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

  if (loading) return <Loading label="Loading teams" />
  if (!state) {
    return error ? (
      <EmptyState kind="failed" message={error} onRetry={() => { setError(null); setLoading(true); void refresh().finally(() => setLoading(false)) }} />
    ) : (
      <EmptyState message="No final run yet. Mark a run as final under Runs to manage its teams here." />
    )
  }

  return (
    <>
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
      {/* A half-success is an error on the page, not a passing "done". */}
      <Toast message={error || warning ? null : toast} onDismiss={dismiss} />
    </>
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

/** Search, messages and the tile grid for a loaded final run. */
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

  const teamSteps = useSteps(visibleTeams, filter)

  return (
    <div className="space-y-4">
      <FilterBar search={filter} onSearch={onFilter} placeholder="Team or person name" onClear={() => onFilter("")} />
      <p className="lab-meta" aria-live="polite">
        <span><b>{teams.length}</b> teams</span>
        <span><b>{assignedCount}</b> assigned</span>
        <span data-tone={unassignedIds.length > 0 ? "wait" : "go"}>{unassignedIds.length} unassigned</span>
      </p>

      {published && <Notice tone="wait">Results published. Teams are read-only.</Notice>}
      {error && <Notice tone="fail">{error}</Notice>}
      {warning && <Notice tone="wait">{warning}</Notice>}

      <div className="lab-grid" data-cols="3" aria-busy={busy}>
        {showUnassigned && (
          <UnassignedTile
            visibleIds={visibleUnassigned}
            resetKey={filter}
            people={peopleView}
            allTeams={teams}
            readOnly={published}
            disabled={busy}
            onMove={onMove}
          />
        )}
        {teamSteps.visible.map(({ team, memberIds }) => (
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
      </div>
      <ShowMore {...teamSteps} />
      {filter.trim() !== "" && visibleTeams.length === 0 && visibleUnassigned.length === 0 && (
        <EmptyState kind="nomatch" message="No team or person matches that." />
      )}
    </div>
  )
}
