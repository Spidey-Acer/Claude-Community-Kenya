"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ChevronsDownUp, ChevronsUpDown, Loader2, MessageSquareText, Sparkles } from "lucide-react"
import { apiGet, apiSend } from "../api"
import { collapseAll, expandAll, toggleOpen, type OpenSet } from "../reviewCollapse"
import { ReviewTeam, ReviewTeamState, emptyReviewState, ReviewCard } from "./ReviewCard"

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
export function ReviewsSection({ cohort }: { cohort: string }) {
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
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (loadError && !teams) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {loadError}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">Team reviews</h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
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
          className="adm-btn"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {generatingAll ? "Generating…" : "Generate missing drafts"}
        </button>
        <span className="text-[13px] font-mono text-[var(--adm-text-2)]">
          {counts.drafted}/{counts.total} drafted ·{" "}
          <span className={counts.approved === counts.total && counts.total > 0 ? "text-[var(--adm-go)]" : ""}>
            {counts.approved}/{counts.total} approved
          </span>
        </span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpenIds(expandAll(allIds))}
            disabled={allOpen || allIds.length === 0}
            className="flex items-center gap-1.5 rounded px-2 py-1 text-[13px] font-mono text-[var(--adm-text-2)] transition-colors hover:text-[var(--adm-wait)] disabled:opacity-40 disabled:hover:text-[var(--adm-text-2)]"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden />
            Expand all
          </button>
          <span className="h-3 w-px bg-[var(--adm-l3)]" aria-hidden />
          <button
            type="button"
            onClick={() => setOpenIds(collapseAll(dirtyIds))}
            disabled={collapsibleCount === 0}
            title={dirtyIds.length > 0 ? "Cards with unsaved edits stay open." : undefined}
            className="flex items-center gap-1.5 rounded px-2 py-1 text-[13px] font-mono text-[var(--adm-text-2)] transition-colors hover:text-[var(--adm-wait)] disabled:opacity-40 disabled:hover:text-[var(--adm-text-2)]"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden />
            Collapse all
          </button>
        </div>
      </div>

      {generateAllStatus && (
        <div
          role="status"
          className="rounded border border-[color-mix(in_srgb,var(--adm-info)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-info)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-info)]"
        >
          {generateAllStatus}
        </div>
      )}

      {loadError && (
        <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
          {loadError}
        </div>
      )}

      {(teams ?? []).length === 0 ? (
        <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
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

      <p className="flex items-start gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
        <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--adm-info)]" aria-hidden />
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
