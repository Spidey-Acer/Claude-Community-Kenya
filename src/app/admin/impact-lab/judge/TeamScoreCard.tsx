"use client"

import { Check, ExternalLink, Loader2 } from "lucide-react"
import { Notice } from "@/components/admin/impact-lab/Notice"
import {
  scoreTotal,
  type JudgingCriterion,
  type JudgingRubric,
  type ScoreSheet,
} from "@/lib/impact-lab/judging"

export interface JudgeTeam {
  teamId: string
  teamName: string
  memberCount: number
  submission: {
    teamId: string
    projectName: string
    pitch: string
    repoUrl: string
    demoUrl: string | null
  } | null
}

export interface Draft {
  scores: ScoreSheet
  feedback: string
}

interface TeamScoreCardProps {
  team: JudgeTeam
  rubric: JudgingRubric
  draft: Draft
  saving: boolean
  unsaved: boolean
  saveError: string
  onScore: (criterionKey: string, value: number) => void
  onFeedback: (value: string) => void
  onSave: () => void
}

/** Every selectable value for one criterion, built from its own min/max. */
function scaleFor(criterion: JudgingCriterion): number[] {
  return Array.from(
    { length: criterion.max - criterion.min + 1 },
    (_, i) => criterion.min + i
  )
}

// The labelled 1-5 scale stays one column so its anchor text is legible; an
// unlabelled one (up to 1-10) packs into a grid of at most 5 columns.
function gridColsClass(criterion: JudgingCriterion, labeled: boolean): string {
  if (labeled) return "grid-cols-1"
  return criterion.max - criterion.min + 1 <= 4 ? "grid-cols-4" : "grid-cols-5"
}

/**
 * One team's scorecard. The scale — how many buttons, what they're labeled —
 * comes entirely from the rubric passed in, because a fixed five-button 1–5
 * row cannot represent a criterion the panel scored out of 10. A running
 * total that always comes from `scoreTotal(draft.scores, rubric)` rather than
 * a second calculation living in this component.
 */
export function TeamScoreCard({
  team,
  rubric,
  draft,
  saving,
  unsaved,
  saveError,
  onScore,
  onFeedback,
  onSave,
}: TeamScoreCardProps) {
  const total = scoreTotal(draft.scores, rubric)
  const totalLabel = rubric.scoring === "points" ? "Total" : "Weighted total"

  return (
    <div className="space-y-5 p-3 sm:p-5">
      <div>
        <p className="text-base font-semibold text-[var(--adm-text)]">{team.submission?.projectName ?? "No submission"}</p>
        {team.submission?.pitch && <p className="mt-1 text-sm leading-relaxed text-[var(--adm-text-2)]">{team.submission.pitch}</p>}
        <p className="lab-meta mt-1.5">
          {team.teamName} · {team.memberCount} member{team.memberCount === 1 ? "" : "s"}
        </p>
        {team.submission && (
          <div className="flex flex-wrap gap-4">
            {[
              ["Repo", team.submission.repoUrl],
              ["Demo", team.submission.demoUrl],
            ].map(
              ([name, url]) =>
                url && (
                  <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="adm-link">
                    {name} <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )
            )}
          </div>
        )}
      </div>

      <div className="space-y-5">
        {rubric.criteria.map((criterion) => {
          const selected = draft.scores[criterion.key]
          const labels = rubric.scoreLabels
          return (
            <div key={criterion.key}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-[var(--adm-text)]">{criterion.label}</p>
                <span className="lab-meta shrink-0">{criterion.weight} pts</span>
              </div>
              <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--adm-text-2)]">{criterion.guidance}</p>

              <div role="radiogroup" aria-label={criterion.label} className={`mt-2 grid gap-2 ${gridColsClass(criterion, !!labels)}`}>
                {scaleFor(criterion).map((value) => {
                  const isSelected = selected === value
                  const anchor = labels?.[value]
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={anchor ? `${criterion.label}: ${value}, ${anchor}` : `${criterion.label}: ${value} of ${criterion.max}`}
                      onClick={() => onScore(criterion.key, value)}
                      className={`lab-score ${labels ? "lab-score-labelled" : ""}`}
                    >
                      <b>{value}</b>
                      {anchor && <span>{anchor}</span>}
                      {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden />}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <p className="rounded border border-[var(--adm-line)] p-3 text-center">
        <span className="lab-meta justify-center">{totalLabel}</span>
        <span className="lab-count">{total}</span>
        <span className="text-sm text-[var(--adm-muted)]"> / {rubric.totalOutOf}</span>
      </p>

      <div className="adm-field">
        <label htmlFor={`feedback-${team.teamId}`}>Feedback for the team (optional)</label>
        <textarea
          id={`feedback-${team.teamId}`}
          value={draft.feedback}
          onChange={(e) => onFeedback(e.target.value)}
          rows={3}
          placeholder="What stood out, what to work on"
          className="adm-input"
        />
      </div>

      {saveError && <Notice tone="fail">{saveError}</Notice>}

      <button type="button" onClick={onSave} disabled={saving} className="adm-btn w-full" data-variant={unsaved ? "primary" : undefined}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Saving
          </>
        ) : unsaved ? (
          "Save score"
        ) : (
          "Saved. Tap to save again"
        )}
      </button>
    </div>
  )
}
