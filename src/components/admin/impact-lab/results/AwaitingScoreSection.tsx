"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Save, Sparkles } from "lucide-react"
import { apiGet, apiSend } from "../api"
import type { SerializedRubric } from "@/lib/impact-lab/judging"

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
export function AwaitingScoreSection({ cohort }: { cohort: string }) {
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
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (loadError || !teams || !rubric) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {loadError ?? "No data"}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">
          Teams awaiting a score
        </h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
          These teams submitted work but no judge ever reached their table. Without a
          score they would be published with no result at all.
        </p>
      </div>

      {savedTeams.length > 0 && (
        <div
          role="status"
          className="rounded border border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-go)]"
        >
          Saved as organiser review: {savedTeams.map((t) => t.teamName).join(", ")}
        </div>
      )}

      {teams.length === 0 ? (
        <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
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
              className="space-y-4 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4"
            >
              <div>
                <p className="text-[13px] font-mono font-semibold text-[var(--adm-text)]">
                  {team.teamName}
                </p>
                <p className="text-[13px] font-mono text-[var(--adm-text-2)]">{team.projectName}</p>
                <div className="mt-1 flex flex-wrap gap-3 text-[13px] font-mono">
                  <a
                    href={team.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--adm-info)] underline"
                  >
                    repo
                  </a>
                  {team.demoUrl && (
                    <a
                      href={team.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[var(--adm-info)] underline"
                    >
                      demo link
                    </a>
                  )}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(team.submission).map(([label, value]) => (
                  <div key={label} className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] p-3">
                    <p className="text-[13px] font-mono text-[var(--adm-muted)]">
                      {label}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-[13px] font-mono text-[var(--adm-text)]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void draft(team.teamId)}
                disabled={state.drafting}
                className="adm-btn"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {state.drafting ? "Drafting…" : "Draft with Claude"}
              </button>

              <p className="text-[13px] font-mono text-[var(--adm-wait)]">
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
                      className="text-[13px] font-mono text-[var(--adm-text)]"
                    >
                      {criterion.label}
                      <span className="ml-1 text-[var(--adm-muted)]">· {criterion.weight}pts</span>
                    </label>
                    <input
                      id={`${team.teamId}-${criterion.key}`}
                      type="number"
                      min={criterion.min}
                      max={criterion.max}
                      step={1}
                      value={state.scores[criterion.key] ?? ""}
                      onChange={(e) => setScore(team.teamId, criterion.key, e.target.value)}
                      className="adm-input"
                    />
                    <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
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
                  className="adm-btn" data-variant="primary"
                >
                  <Save className="h-3.5 w-3.5" />
                  {state.saving ? "Saving…" : "Save"}
                </button>
                {state.error && (
                  <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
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
