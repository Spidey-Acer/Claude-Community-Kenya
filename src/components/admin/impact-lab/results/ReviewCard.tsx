"use client"

import { AlertTriangle, CheckCircle2, ChevronRight, Save, Sparkles } from "lucide-react"
import { reviewExcerpt } from "../reviewCollapse"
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

export interface ReviewTeam {
  teamId: string
  teamName: string
  projectName: string
  track: string
  judgeNotes: ReviewJudgeNote[]
  review: ReviewRecord | null
}

export interface ReviewTeamState {
  /** Local edit of the review text; null = not touched, show the server's. */
  draftText: string | null
  busy: "generate" | "save" | "approve" | null
  /** Set after a 409 REVIEW_PROTECTED — the next generate press sends force. */
  confirmRegenerate: boolean
  error: string | null
}

export function emptyReviewState(): ReviewTeamState {
  return { draftText: null, busy: null, confirmRegenerate: false, error: null }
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
        "pointer-events-none absolute inset-x-3 -top-px h-px bg-[linear-gradient(90deg,transparent,var(--adm-wait)_22%,var(--adm-wait)_78%,transparent)] transition-[opacity,box-shadow] duration-300 motion-reduce:transition-none",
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
export function ReviewCard({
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
        "relative rounded-lg border bg-[var(--adm-l1)] transition-[border-color,box-shadow] duration-300 motion-reduce:transition-none",
        open
          ? "border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] shadow-[0_0_36px_-14px_rgba(217,119,87,0.55)]"
          : "border-[var(--adm-line)] hover:border-[var(--adm-line-strong)]"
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
          "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[color-mix(in_srgb,var(--adm-wait)_60%,transparent)]",
          open && "bg-[linear-gradient(180deg,rgba(217,119,87,0.06),transparent_85%)]"
        )}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-300 motion-reduce:transition-none",
            open ? "rotate-90 text-[var(--adm-wait)]" : "text-[var(--adm-muted)]"
          )}
        />
        <span className="min-w-0">
          <span
            id={headingId}
            className="block truncate text-[13px] font-mono font-semibold text-[var(--adm-text)]"
          >
            {team.projectName}
          </span>
          <span className="block truncate text-[13px] font-mono text-[var(--adm-text-2)]">{team.teamName}</span>
        </span>
        <span
          aria-hidden={open}
          className={cn(
            "hidden min-w-0 truncate text-[13px] font-mono transition-opacity duration-200 motion-reduce:transition-none md:block",
            excerpt ? "text-[var(--adm-muted)]" : "text-[var(--adm-muted)]",
            open ? "opacity-0" : "opacity-100"
          )}
        >
          {excerpt || "No draft yet"}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {dirty && (
            <span className="rounded border border-[color-mix(in_srgb,var(--adm-wait)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] px-2 py-1 text-[13px] font-mono text-[var(--adm-wait)]">
              Unsaved
            </span>
          )}
          <span
            className={
              approved
                ? "rounded border border-[color-mix(in_srgb,var(--adm-go)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] px-2 py-1 text-[13px] font-mono text-[var(--adm-go)]"
                : team.review
                  ? "rounded border border-[color-mix(in_srgb,var(--adm-wait)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] px-2 py-1 text-[13px] font-mono text-[var(--adm-wait)]"
                  : "rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] px-2 py-1 text-[13px] font-mono text-[var(--adm-muted)]"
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
                className="rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_5%,transparent)] p-3"
              >
                <p className="text-[13px] font-mono text-[var(--adm-wait)]">
                  Judge&apos;s note — {note.judgeName} (publishes as a quote under the judge&apos;s
                  name)
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] font-mono italic text-[var(--adm-text)]">
                  &ldquo;{note.text}&rdquo;
                </p>
              </div>
            ))}

            {team.review && (
              <p className="text-[13px] font-mono text-[var(--adm-muted)]">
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
              className="adm-input"
            />

            {state.confirmRegenerate && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-wait)]"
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
                className="adm-btn"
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
                className="adm-btn" data-variant="primary"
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
                      ? "flex items-center gap-2 rounded border border-[var(--adm-line)] bg-[var(--adm-l2)] px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)] transition-colors hover:bg-[var(--adm-l3)] disabled:opacity-40"
                      : "flex items-center gap-2 rounded border border-[color-mix(in_srgb,var(--adm-go)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] px-3 py-2 text-[13px] font-mono text-[var(--adm-go)] transition-colors hover:bg-[color-mix(in_srgb,var(--adm-go)_16%,transparent)] disabled:opacity-40"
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
                <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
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
