"use client"

import { useCallback, useEffect, useState } from "react"
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Info,
  Loader2,
  Minus,
  Trash2,
} from "lucide-react"
import { apiGet, apiSend } from "./api"
import { CloseJudgingToggle } from "./CloseJudgingToggle"
import { OnStagePanel } from "./OnStagePanel"

interface AuditCriterion {
  key: string
  label: string
}

interface AuditSheet {
  teamId: string
  teamName: string
  projectName: string | null
  total: number
  scores: Record<string, number>
  writeupOnly: boolean
  scoredAt: string
}

interface JudgeAudit {
  judgeEmail: string
  judgeName: string
  teamsScored: number
  mean: number
  firstScoredAt: string
  lastScoredAt: string
  sheets: AuditSheet[]
}

interface AuditData {
  judges: JudgeAudit[]
  totalOutOf: number
  criteria: AuditCriterion[]
  /**
   * The run every sheet below belongs to. Null before a run is marked final —
   * in which case there are no judges either. Needed to name the run when
   * removing a judge's scores.
   */
  finalRunId: string | null
}

interface PreviewRow {
  teamId: string
  teamName: string
  projectName: string | null
  baseRank: number
  previewRank: number | null
  baseAverage: number
  previewAverage: number | null
  move: number | null
}

interface PreviewData {
  rows: PreviewRow[]
  orphaned: string[]
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("en-KE", { dateStyle: "short", timeStyle: "short" })
}

/**
 * Per-judge audit.
 *
 * Four judges scored this hackathon on visibly different scales — means
 * roughly 24 points apart on a 100-point total. An aggregate leaderboard
 * hides that entirely, and it changes how the whole result should be read,
 * so the calibration gap is the first thing rendered here rather than
 * something an organiser has to compute from the sheets below.
 */
export function JudgesTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<AuditData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  // Which judge the organiser has clicked "Remove scores" on, awaiting the
  // inline confirm. One at a time: a confirm on every row at once is how the
  // wrong one gets clicked.
  const [confirming, setConfirming] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)

  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [preview, setPreview] = useState<PreviewData | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await apiGet<AuditData>(`/api/admin/impact-lab/judging/audit?cohort=${cohort}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load judge audit")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const runPreview = useCallback(async () => {
    setPreviewLoading(true)
    try {
      setPreview(
        await apiSend<PreviewData>("/api/admin/impact-lab/judging/preview", "POST", {
          cohort,
          exclude: [...excluded],
        })
      )
      setPreviewError(null)
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Failed to load exclusion preview")
    } finally {
      setPreviewLoading(false)
    }
  }, [cohort, excluded])

  useEffect(() => {
    if (data && data.judges.length > 0) void runPreview()
  }, [data, runPreview])

  /**
   * Delete every score one judge recorded for this run, then reload.
   *
   * The one destructive action on this screen: it exists for test judges left
   * in the average after a rehearsal, and it is irreversible, which is why it
   * is behind an inline confirm that names the count and the judge.
   */
  async function removeScores(judge: JudgeAudit) {
    if (!data?.finalRunId) return
    setRemoving(judge.judgeEmail)
    setRemoveError(null)
    try {
      await apiSend(
        `/api/admin/impact-lab/judging?runId=${encodeURIComponent(data.finalRunId)}` +
          `&judgeId=${encodeURIComponent(judge.judgeEmail)}`,
        "DELETE"
      )
      setConfirming(null)
      await load()
    } catch (e) {
      setRemoveError(e instanceof Error ? e.message : "Failed to remove those scores")
    } finally {
      setRemoving(null)
    }
  }

  const toggleExcluded = (email: string) => {
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(email)) next.delete(email)
      else next.add(email)
      return next
    })
  }

  // The stage control sits above every branch below, including the loading and
  // empty ones: the desk needs it from the first pitch, which is before any
  // judge has saved a sheet and therefore before this tab has an audit to show.
  // The close-judging toggle needs a final run to act on, so it only renders
  // once `data.finalRunId` is known — `data` may still be the previous
  // successful load while `loading` is true again (a refetch), which is why
  // this reads `data?.finalRunId` rather than only appearing in one branch.
  const withStage = (body: React.ReactNode) => (
    <div className="space-y-4">
      <OnStagePanel cohort={cohort} />
      {data?.finalRunId && <CloseJudgingToggle runId={data.finalRunId} />}
      {body}
    </div>
  )

  if (loading) {
    return withStage(
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (error || !data) {
    return withStage(
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {error ?? "No data"}
      </div>
    )
  }

  if (!data.finalRunId) {
    return withStage(
      <p className="p-8 text-center text-sm font-body text-text-faint">
        No final run yet — mark a run final to see judge activity.
      </p>
    )
  }

  if (data.judges.length === 0) {
    return withStage(
      <p className="p-8 text-center text-sm font-body text-text-faint">
        No scores yet — judge activity appears here as soon as the first scorecard is saved.
      </p>
    )
  }

  const toggle = (email: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(email)) next.delete(email)
      else next.add(email)
      return next
    })
  }

  const byMean = [...data.judges].sort((a, b) => b.mean - a.mean)
  const highest = byMean[0]
  const lowest = byMean[byMean.length - 1]
  const spread = Math.round((highest.mean - lowest.mean) * 10) / 10

  return withStage(
    <div className="space-y-4">
      {data.judges.length > 1 && (
        <div className="rounded-lg border border-amber/40 bg-amber/10 p-4">
          <p className="text-[10px] font-body uppercase tracking-wider text-amber">
            Calibration spread
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] font-body">
            <span className="text-text-primary">
              Highest — <span className="text-green-primary">{highest.judgeName}</span> ({highest.mean})
            </span>
            <span className="text-text-faint">vs</span>
            <span className="text-text-primary">
              Lowest — <span className="text-red">{lowest.judgeName}</span> ({lowest.mean})
            </span>
            <span className="text-text-dim">
              gap: <span className="font-semibold text-amber">{spread}</span> points out of{" "}
              {data.totalOutOf}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {data.judges.map((judge) => {
          const isOpen = expanded.has(judge.judgeEmail)
          return (
            <div
              key={judge.judgeEmail}
              className="overflow-hidden rounded-lg border border-border-default bg-bg-secondary"
            >
              {/* The expand toggle and the remove control are siblings, not
                  nested: a button inside a button is invalid HTML and the
                  inner click would toggle the row as well as fire. */}
              <div className="flex items-start gap-2 pr-3">
              <button
                onClick={() => toggle(judge.judgeEmail)}
                className="flex flex-1 flex-wrap items-center justify-between gap-3 p-4 text-left hover:bg-bg-card"
              >
                <div className="flex items-center gap-2">
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-faint" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-faint" />
                  )}
                  <span className="text-[12px] font-body font-semibold text-text-primary">
                    {judge.judgeName}
                  </span>
                  <span className="text-[10px] font-body text-text-faint">{judge.judgeEmail}</span>
                </div>
                <div className="flex items-center gap-4 text-[11px] font-body text-text-dim">
                  <span>{judge.teamsScored} teams</span>
                  <span className="font-semibold text-green-primary">mean {judge.mean}</span>
                  <span className="text-text-faint">
                    {formatTime(judge.firstScoredAt)} &ndash; {formatTime(judge.lastScoredAt)}
                  </span>
                </div>
              </button>
                <button
                  onClick={() =>
                    setConfirming((prev) =>
                      prev === judge.judgeEmail ? null : judge.judgeEmail
                    )
                  }
                  disabled={!data.finalRunId}
                  title="Remove this judge's scores"
                  className="mt-4 flex shrink-0 items-center gap-1.5 rounded border border-border-default px-2.5 py-1.5 text-[11px] font-body text-text-dim hover:border-red/40 hover:text-red disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" /> Remove scores
                </button>
              </div>

              {confirming === judge.judgeEmail && (
                <div className="border-t border-red/30 bg-red/5 p-4">
                  <p className="text-[11px] font-body text-red">
                    Delete {judge.teamsScored} score
                    {judge.teamsScored === 1 ? "" : "s"} by {judge.judgeName}? This
                    cannot be undone.
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      onClick={() => void removeScores(judge)}
                      disabled={removing === judge.judgeEmail}
                      className="rounded border border-red/40 bg-red/10 px-3 py-1.5 text-[11px] font-body text-red hover:bg-red/20 disabled:opacity-50"
                    >
                      {removing === judge.judgeEmail ? "Deleting…" : "Delete them"}
                    </button>
                    <button
                      onClick={() => setConfirming(null)}
                      className="rounded border border-border-default px-3 py-1.5 text-[11px] font-body text-text-dim hover:bg-bg-card"
                    >
                      Cancel
                    </button>
                  </div>
                  {removeError && (
                    <p role="alert" className="mt-2 text-[11px] font-body text-red">
                      {removeError}
                    </p>
                  )}
                </div>
              )}

              {isOpen && (
                <div className="overflow-x-auto border-t border-border-default">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border-default">
                        {[
                          "Team",
                          "Project",
                          ...data.criteria.map((c) => c.label),
                          "Total",
                          "Basis",
                        ].map((h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-4 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-default">
                      {judge.sheets.map((sheet) => (
                        <tr key={sheet.teamId} className="hover:bg-bg-card">
                          <td className="whitespace-nowrap px-4 py-2 text-[11px] font-body text-text-primary">
                            {sheet.teamName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2 text-[11px] font-body text-text-dim">
                            {sheet.projectName ?? "—"}
                          </td>
                          {data.criteria.map((c) => (
                            <td key={c.key} className="px-4 py-2 text-[11px] font-body text-text-dim">
                              {sheet.scores[c.key] ?? "—"}
                            </td>
                          ))}
                          <td className="px-4 py-2 text-[11px] font-body font-semibold text-green-primary">
                            {sheet.total}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2 text-[11px] font-body text-text-faint">
                            {sheet.writeupOnly ? "Write-up" : "Live demo"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/*
       * Exclusion preview — read only. Recomputes `standings()` with one or
       * more judges' sheets dropped, purely so an organiser can see WHY a
       * result reads the way it does; ticking a box here never touches the
       * published run.
       */}
      <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
        <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          Exclusion preview
        </p>

        <div className="flex items-start gap-2 rounded border border-cyan/30 bg-cyan/10 p-3 text-[11px] font-body text-cyan">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>Preview only. This cannot change published results.</span>
        </div>

        <div className="flex flex-wrap gap-3">
          {data.judges.map((judge) => (
            <label
              key={judge.judgeEmail}
              className="flex items-center gap-1.5 rounded border border-border-default bg-bg-card px-2.5 py-1.5 text-[11px] font-body text-text-primary"
            >
              <input
                type="checkbox"
                checked={excluded.has(judge.judgeEmail)}
                onChange={() => toggleExcluded(judge.judgeEmail)}
                className="accent-green-primary"
              />
              {judge.judgeName}
            </label>
          ))}
        </div>

        {previewLoading && (
          <div className="p-4 text-center">
            <Loader2 className="mx-auto h-4 w-4 animate-spin text-text-faint" />
          </div>
        )}

        {previewError && (
          <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
            {previewError}
          </div>
        )}

        {!previewLoading && !previewError && preview && (
          <>
            {preview.orphaned.length > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded border border-amber/40 bg-amber/10 p-3 text-[11px] font-body text-amber"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Excluding these judges would leave {preview.orphaned.length} team
                  {preview.orphaned.length === 1 ? "" : "s"} with no scores at all:{" "}
                  {preview.orphaned.join(", ")}
                </span>
              </div>
            )}

            <div className="overflow-x-auto rounded border border-border-default">
              {preview.rows.length === 0 ? (
                <p className="p-8 text-center text-sm font-body text-text-faint">
                  No scores recorded yet.
                </p>
              ) : (
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border-default">
                      {["Team", "Project", "Base rank", "Preview rank", "Move", "Base avg", "Preview avg"].map(
                        (h) => (
                          <th
                            key={h}
                            className="whitespace-nowrap px-4 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-default">
                    {preview.rows.map((row) => (
                      <tr
                        key={row.teamId}
                        className={row.previewRank === null ? "bg-amber/5" : "hover:bg-bg-card"}
                      >
                        <td className="whitespace-nowrap px-4 py-2 text-[11px] font-body text-text-primary">
                          {row.teamName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-[11px] font-body text-text-dim">
                          {row.projectName ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-[11px] font-body text-text-faint">{row.baseRank}</td>
                        <td className="px-4 py-2 text-[11px] font-body text-text-primary">
                          {row.previewRank ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-[11px] font-body">
                          {row.move === null ? (
                            <span className="text-text-faint">—</span>
                          ) : row.move > 0 ? (
                            <span className="flex items-center gap-1 text-green-primary">
                              <ArrowUp className="h-3 w-3" /> {row.move}
                            </span>
                          ) : row.move < 0 ? (
                            <span className="flex items-center gap-1 text-red">
                              <ArrowDown className="h-3 w-3" /> {Math.abs(row.move)}
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-text-faint">
                              <Minus className="h-3 w-3" /> 0
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-[11px] font-body font-semibold text-green-primary">
                          {row.baseAverage}
                        </td>
                        <td className="px-4 py-2 text-[11px] font-body text-text-dim">
                          {row.previewAverage ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
