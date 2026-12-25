"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { apiGet, apiSend } from "@/components/admin/impact-lab/api"
import { Loading } from "@/components/admin/impact-lab/Notice"
import { ShowMore, useSteps } from "@/components/admin/impact-lab/ShowMore"
import { useUnsavedWarning } from "@/components/admin/impact-lab/useUnsavedWarning"
import {
  isComplete,
  type JudgingRubric,
  type ScoreSheet,
} from "@/lib/impact-lab/judging"
import { TeamScoreCard, type Draft, type JudgeTeam } from "./TeamScoreCard"

interface JudgingData {
  finalRunId: string | null
  teams: JudgeTeam[]
  mine: Record<string, { scores: ScoreSheet; feedback: string | null }>
  standings: { teamId: string; average: number; judgeCount: number }[]
  /**
   * The rubric this cohort is judged on. Optional in the type only because it
   * arrives over the wire; there is no default, and the screen refuses to
   * render without it rather than score against guessed criteria.
   */
  rubric?: JudgingRubric
}

const EMPTY_DRAFT: Draft = { scores: {}, feedback: "" }

/**
 * Judge-facing scoring screen. One team open at a time (an accordion, not a
 * long scroll of forms) so a judge holding a phone can find their place
 * again after a demo interrupts them. A partial card is always saveable —
 * this replaces a form that made feedback required, and demos run too fast
 * to let that block a score again.
 */
export function JudgeScoringScreen({ cohort }: { cohort: string }) {
  const [data, setData] = useState<JudgingData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, Draft>>({})
  const [expanded, setExpanded] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})
  const [search, setSearch] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismiss = useCallback(() => setToast(null), [])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await apiGet<JudgingData>(
        `/api/admin/impact-lab/judging?cohort=${cohort}`
      )
      setData(res)

      const initial: Record<string, Draft> = {}
      for (const team of res.teams) {
        const mine = res.mine[team.teamId]
        initial[team.teamId] = { scores: mine?.scores ?? {}, feedback: mine?.feedback ?? "" }
      }
      setDrafts(initial)
      setSavedSnapshot(initial)

      // Land on the first team this judge hasn't finished, so opening the
      // page mid-event drops them where they left off rather than at the top.
      const firstUnfinished = res.rubric
        ? res.teams.find((t) => !isComplete(initial[t.teamId]?.scores ?? {}, res.rubric))
        : undefined
      setExpanded(firstUnfinished?.teamId ?? res.teams[0]?.teamId ?? null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load teams")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  function updateDraft(teamId: string, patch: Partial<Draft>) {
    setDrafts((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] ?? EMPTY_DRAFT), ...patch },
    }))
  }

  async function save(teamId: string) {
    const draft = drafts[teamId] ?? EMPTY_DRAFT
    if (Object.keys(draft.scores).length === 0) {
      setSaveErrors((prev) => ({
        ...prev,
        [teamId]: "Score at least one criterion before saving.",
      }))
      return
    }
    setSavingId(teamId)
    setSaveErrors((prev) => ({ ...prev, [teamId]: "" }))
    try {
      await apiSend(`/api/admin/impact-lab/judging?cohort=${cohort}`, "POST", {
        teamId,
        scores: draft.scores,
        feedback: draft.feedback,
      })
      setSavedSnapshot((prev) => ({ ...prev, [teamId]: draft }))
      setToast({ tone: "go", text: "Score saved" })
    } catch (e) {
      setSaveErrors((prev) => ({
        ...prev,
        [teamId]: e instanceof Error ? e.message : "Failed to save",
      }))
    } finally {
      setSavingId(null)
    }
  }

  const progress = useMemo(() => {
    const teams = data?.teams ?? []
    const rubric = data?.rubric
    const done = rubric
      ? teams.filter((t) => isComplete(drafts[t.teamId]?.scores ?? {}, rubric)).length
      : 0
    return { done, total: teams.length }
  }, [data, drafts])

  useUnsavedWarning(Object.keys(drafts).some((id) => JSON.stringify(drafts[id]) !== JSON.stringify(savedSnapshot[id] ?? EMPTY_DRAFT)))

  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    const teams = data?.teams ?? []
    return q ? teams.filter((t) => `${t.teamName} ${t.submission?.projectName ?? ""}`.toLowerCase().includes(q)) : teams
  }, [data, search])
  const steps = useSteps(found, search)

  if (loading) return <Loading label="Loading teams" />

  if (loadError || !data) {
    return <EmptyState kind="failed" message={loadError ?? "No data"} onRetry={() => void load()} />
  }

  if (!data.finalRunId || data.teams.length === 0) {
    return <EmptyState message="There is nothing to judge until an organiser marks a run final." />
  }

  // Deliberately no fallback — see JudgeScoring.tsx. Defaulting to the Impact
  // Lab rubric would render a plausible-looking scorecard on the wrong criteria.
  const rubric = data.rubric
  if (!rubric) {
    return (
      <EmptyState
        kind="failed"
        message="The judging rubric for this event did not load. Scoring is disabled rather than risk recording scores against the wrong criteria."
        onRetry={() => void load()}
      />
    )
  }

  return (
    <div className="space-y-3">
      <p className="lab-meta" aria-live="polite">
        <span className="lab-count">{progress.done}</span>
        <span>of {progress.total} teams scored</span>
      </p>
      <FilterBar search={search} onSearch={setSearch} placeholder="Team or project" onClear={() => setSearch("")} />
      {found.length === 0 && <EmptyState kind="nomatch" message="No team matches that." />}

      {steps.visible.map((team) => {
        const draft = drafts[team.teamId] ?? EMPTY_DRAFT
        const snapshot = savedSnapshot[team.teamId] ?? EMPTY_DRAFT
        const unsaved = JSON.stringify(draft) !== JSON.stringify(snapshot)
        const complete = isComplete(draft.scores, rubric)
        const started = Object.keys(draft.scores).length > 0
        const isOpen = expanded === team.teamId
        const [tone, label] = unsaved
          ? ["wait", "Unsaved"]
          : complete
            ? ["go", "Scored"]
            : started
              ? ["wait", "In progress"]
              : ["done", "Not started"]

        return (
          <div key={team.teamId} className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)]">
            <button
              type="button"
              onClick={() => setExpanded(isOpen ? null : team.teamId)}
              aria-expanded={isOpen}
              className="flex min-h-16 w-full items-center justify-between gap-3 px-3 py-2 text-left"
            >
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="block text-base font-semibold text-[var(--adm-text)]">{team.teamName}</span>
                <span className="block text-[13px] text-[var(--adm-muted)]">
                  {team.submission?.projectName ?? "No submission"}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="adm-badge" data-tone={tone}>{label}</span>
                <ChevronDown className={`h-4 w-4 text-[var(--adm-muted)] ${isOpen ? "rotate-180" : ""}`} aria-hidden />
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-[var(--adm-line)]">
                <TeamScoreCard
                  team={team}
                  rubric={rubric}
                  draft={draft}
                  saving={savingId === team.teamId}
                  unsaved={unsaved}
                  saveError={saveErrors[team.teamId] ?? ""}
                  onScore={(key, value) => updateDraft(team.teamId, { scores: { ...draft.scores, [key]: value } })}
                  onFeedback={(value) => updateDraft(team.teamId, { feedback: value })}
                  onSave={() => save(team.teamId)}
                />
              </div>
            )}
          </div>
        )
      })}
      <ShowMore {...steps} />
      <Toast message={toast} onDismiss={dismiss} />
    </div>
  )
}
