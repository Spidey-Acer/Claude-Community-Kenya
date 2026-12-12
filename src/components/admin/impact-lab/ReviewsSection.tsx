"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Loader2,
  MessageSquareText,
  Save,
  Sparkles,
} from "lucide-react"
import { apiGet, apiSend } from "./api"
import { collapseAll, expandAll, reviewExcerpt, toggleOpen, type OpenSet } from "./reviewCollapse"
import { cn } from "@/lib/utils"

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
  draftText: string | null
  busy: "generate" | "save" | "approve" | null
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

export function ReviewsSection({ cohort }: { cohort: string }) {
  const [teams, setTeams] = useState<ReviewTeam[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [states, setStates] = useState<Record<string, ReviewTeamState>>({})
  const [generatingAll, setGeneratingAll] = useState(false)
  const [generateAllStatus, setGenerateAllStatus] = useState<string | null>(null)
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
  const collapsibleCount = allIds.filter((id) => openIds.has(id) && !dirtyIds.includes(id)).length

  const toggleCard = useCallback((teamId: string) => {
    setOpenIds((prev) => toggleOpen(prev, teamId))
  }, [])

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
  generatingAll: boolean
  onToggle: () => void
  onEdit: (text: string) => void
  onGenerate: (force: boolean) => void
  onSave: () => void
  onApprove: (approve: boolean) => void
}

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
