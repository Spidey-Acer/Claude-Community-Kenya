"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, Loader2, Sparkles } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { cn } from "@/lib/utils"
import type { SerializedRubric } from "@/lib/impact-lab/judging/judging"

interface AwaitingTeam {
  teamId: string
  teamName: string
  projectName: string
  track: string
  submission: {
    projectName: string
    repoUrl: string | null
    demoUrl: string | null
    description: string | null
    writeup: string | null
  }
}

interface DraftResult {
  teamId: string
  teamName: string
  scores: Record<string, number>
  total: number
  error?: string
}

interface TeamDraftState {
  drafting: boolean
  result: DraftResult | null
  confirmed: boolean
  saving: boolean
  saved: boolean
  error: string | null
}

function emptyState(): TeamDraftState {
  return { drafting: false, result: null, confirmed: false, saving: false, saved: false, error: null }
}

export function AwaitingScoreSection({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<AwaitingTeam[] | null>(null)
  const [rubric, setRubric] = useState<SerializedRubric | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [states, setStates] = useState<Record<string, TeamDraftState>>({})

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [awaitingData, rubricData] = await Promise.all([
        apiGet<{ teams: AwaitingTeam[] }>(
          `/api/admin/impact-lab/judging/writeup?cohort=${cohort}`
        ),
        apiGet<{ rubric: SerializedRubric }>(
          `/api/admin/impact-lab/rubric?cohort=${cohort}`
        ),
      ])
      setTeams(awaitingData.teams)
      setRubric(rubricData.rubric)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const patch = useCallback((teamId: string, next: Partial<TeamDraftState>) => {
    setStates((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] ?? emptyState()), ...next },
    }))
  }, [])

  const stateFor = useCallback(
    (teamId: string): TeamDraftState => states[teamId] ?? emptyState(),
    [states]
  )

  const criteriaNames = useMemo(
    () => rubric?.criteria.map((c) => c.label) ?? [],
    [rubric]
  )

  async function draftScore(teamId: string) {
    patch(teamId, { drafting: true, error: null, result: null, confirmed: false, saved: false })
    try {
      const result = await apiSend<DraftResult>(
        `/api/admin/impact-lab/judging/writeup?cohort=${cohort}`,
        "POST",
        { teamId }
      )
      patch(teamId, { drafting: false, result })
    } catch (e) {
      patch(teamId, {
        drafting: false,
        error: e instanceof Error ? e.message : "Could not draft a score.",
      })
    }
  }

  async function confirmAndSave(teamId: string) {
    const state = stateFor(teamId)
    if (!state.result) return
    patch(teamId, { saving: true, error: null })
    try {
      await apiSend(
        `/api/admin/impact-lab/judging/writeup?cohort=${cohort}`,
        "PUT",
        { teamId, scores: state.result.scores }
      )
      patch(teamId, { saving: false, saved: true })
      await load()
    } catch (e) {
      patch(teamId, {
        saving: false,
        error: e instanceof Error ? e.message : "That didn't save.",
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

  if (loadError) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError}
      </div>
    )
  }

  if (!teams || teams.length === 0) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        Every submitted team has at least one score — nothing to draft.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">
          Teams awaiting a score ({teams.length})
        </h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          These teams submitted but no judge reached their table. Claude drafts scores
          from each team&apos;s written submission — look at each one, and confirm only the
          ones that read fairly.
        </p>
      </div>

      <div className="space-y-3">
        {teams.map((team) => {
          const state = stateFor(team.teamId)
          return (
            <div
              key={team.teamId}
              className="rounded-lg border border-border-default bg-bg-secondary p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-body font-semibold text-text-primary">
                    {team.projectName}
                  </p>
                  <p className="text-[11px] font-body text-text-dim">
                    {team.teamName}
                    {team.track ? ` · ${team.track}` : ""}
                  </p>
                </div>
                {state.saved ? (
                  <span className="rounded border border-green-primary/40 bg-green-primary/10 px-2 py-1 text-[10px] font-body uppercase tracking-wider text-green-primary">
                    Saved
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => void draftScore(team.teamId)}
                    disabled={state.drafting}
                    className="flex items-center gap-2 rounded border border-cyan/30 bg-cyan/10 px-3 py-2 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {state.drafting ? "Drafting…" : "Draft score"}
                  </button>
                )}
              </div>

              {team.submission.writeup && (
                <details>
                  <summary className="cursor-pointer text-[10px] font-body uppercase tracking-wider text-text-faint">
                    Written submission
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-[11px] font-mono leading-relaxed text-text-secondary">
                    {team.submission.writeup}
                  </p>
                </details>
              )}

              {state.result && !state.saved && (
                <div className="space-y-2 rounded border border-amber/30 bg-amber/10 p-3">
                  <p className="text-[10px] font-body uppercase tracking-wider text-amber">
                    Draft scores — review before confirming
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {criteriaNames.map((name) => (
                      <div key={name} className="text-center">
                        <p className="text-[10px] font-body text-text-dim">{name}</p>
                        <p className="text-sm font-body font-bold text-text-primary">
                          {state.result!.scores[name] ?? "–"}
                        </p>
                      </div>
                    ))}
                    <div className="text-center">
                      <p className="text-[10px] font-body text-text-dim">Total</p>
                      <p className="text-sm font-body font-bold text-amber">
                        {state.result.total}
                      </p>
                    </div>
                  </div>
                  {state.result.error && (
                    <p className="text-[11px] font-body text-red">{state.result.error}</p>
                  )}
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-[11px] font-body text-text-dim">
                      <input
                        type="checkbox"
                        checked={state.confirmed}
                        onChange={(e) => patch(team.teamId, { confirmed: e.target.checked })}
                        className="h-3.5 w-3.5 accent-amber"
                      />
                      I have reviewed and these scores read fairly.
                    </label>
                    <button
                      type="button"
                      onClick={() => void confirmAndSave(team.teamId)}
                      disabled={!state.confirmed || state.saving}
                      className={cn(
                        "flex items-center gap-2 rounded border px-3 py-2 text-[11px] font-body uppercase tracking-wider transition-colors disabled:opacity-40",
                        state.confirmed
                          ? "border-green-primary/40 bg-green-primary/10 text-green-primary hover:bg-green-primary/20"
                          : "border-border-default bg-bg-elevated text-text-faint"
                      )}
                    >
                      {state.saving ? "Saving…" : "Confirm & save"}
                    </button>
                  </div>
                </div>
              )}

              {state.error && (
                <p role="alert" className="text-[11px] font-body text-red">
                  {state.error}
                </p>
              )}
            </div>
          )
        })}
      </div>

      <p className="flex items-start gap-2 text-[11px] font-body text-text-dim">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
        <span>
          Scores drafted from a writeup are marked &quot;scored from written submission&quot;
          wherever they appear — results, emails, exports — so everyone knows they were not
          scored live by a judge.
        </span>
      </p>
    </div>
  )
}
