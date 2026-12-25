"use client"

import { useCallback, useEffect, useState, type ComponentProps } from "react"
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Minus, Trash2 } from "lucide-react"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { DataTable } from "@/components/admin/ui/DataTable"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet, apiSend } from "./api"
import { CloseJudgingToggle } from "./CloseJudgingToggle"
import { Loading, Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"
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
  const [search, setSearch] = useState("")

  // Which judge the organiser has clicked "Remove scores" on, awaiting the
  // confirmation.
  const [confirming, setConfirming] = useState<JudgeAudit | null>(null)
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
   * is behind a confirmation that names the count and the judge.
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

  if (loading) return withStage(<Loading label="Loading judges" />)

  if (error || !data) {
    return withStage(<EmptyState kind="failed" message={error ?? "No data"} onRetry={() => void load()} />)
  }

  if (data.judges.length === 0) {
    return withStage(
      <EmptyState
        message={data.finalRunId ? "No judge has saved a score yet." : "No final run yet. Mark a run final to see judge activity."}
      />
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

  const q = search.trim().toLowerCase()
  const matches = (row: { teamName: string; projectName: string | null }) =>
    !q || `${row.teamName} ${row.projectName ?? ""}`.toLowerCase().includes(q)

  const byMean = [...data.judges].sort((a, b) => b.mean - a.mean)
  const highest = byMean[0]
  const lowest = byMean[byMean.length - 1]
  const spread = Math.round((highest.mean - lowest.mean) * 10) / 10

  return withStage(
    <div className="space-y-4">
      {data.judges.length > 1 && (
        <Notice tone="wait">
          Calibration gap: <strong>{spread}</strong> points out of {data.totalOutOf}. Highest {highest.judgeName} ({highest.mean}),
          lowest {lowest.judgeName} ({lowest.mean}).
        </Notice>
      )}

      <FilterBar search={search} onSearch={setSearch} placeholder="Team or project" onClear={() => setSearch("")} />

      {data.judges.map((judge) => {
        const isOpen = expanded.has(judge.judgeEmail)
        return (
          <Panel key={judge.judgeEmail} title={judge.judgeName}>
            <div className="space-y-3">
              <p className="lab-meta">
                <span>{judge.judgeEmail}</span>
                <span>{judge.teamsScored} team{judge.teamsScored === 1 ? "" : "s"}</span>
                <span>mean <b>{judge.mean}</b></span>
                <span>
                  {formatTime(judge.firstScoredAt)} to {formatTime(judge.lastScoredAt)}
                </span>
              </p>
              <div className="lab-actions">
                <button type="button" className="adm-btn" aria-expanded={isOpen} onClick={() => toggle(judge.judgeEmail)}>
                  {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  {isOpen ? "Hide scores" : "Show scores"}
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  data-variant="danger"
                  disabled={!data.finalRunId || removing === judge.judgeEmail}
                  onClick={() => {
                    setRemoveError(null)
                    setConfirming(judge)
                  }}
                >
                  <Trash2 className="h-4 w-4" /> {removing === judge.judgeEmail ? "Deleting" : "Remove scores"}
                </button>
              </div>
              {isOpen && (
                <div className="lab-scroll">
                  <SteppedTable
                    resetKey={search}
                    filtered={Boolean(q)}
                    label={`Scores by ${judge.judgeName}`}
                    emptyMessage="No scores."
                    columns={[
                      { header: "Team" },
                      ...data.criteria.map((c) => ({ header: c.label, numeric: true })),
                      { header: "Total", numeric: true },
                      { header: "Basis" },
                    ]}
                    rows={judge.sheets.filter(matches).map((sheet) => ({
                      id: sheet.teamId,
                      cells: [
                        <span key="t">
                          <strong className="block text-[var(--adm-text)]">{sheet.teamName}</strong>
                          {sheet.projectName ?? "No project"}
                        </span>,
                        ...data.criteria.map((c) => (
                          <span key={c.key}>
                            <span className="lab-cell-label">{c.label} </span>
                            {sheet.scores[c.key] ?? "-"}
                          </span>
                        )),
                        <span key="total" data-tone="go">
                          <span className="lab-cell-label">Total </span>
                          {sheet.total}
                        </span>,
                        sheet.writeupOnly ? "Write-up" : "Live demo",
                      ],
                    }))}
                  />
                </div>
              )}
            </div>
          </Panel>
        )
      })}

      <ConfirmDialog
        open={confirming !== null}
        danger
        busy={removing !== null}
        title="Remove this judge's scores?"
        description={
          confirming
            ? `Delete ${confirming.teamsScored} score${confirming.teamsScored === 1 ? "" : "s"} by ${confirming.judgeName}? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete them"
        error={removeError ?? undefined}
        onCancel={() => setConfirming(null)}
        onConfirm={() => confirming && void removeScores(confirming)}
      />

      {/*
       * Exclusion preview — read only. Recomputes `standings()` with one or
       * more judges' sheets dropped, purely so an organiser can see WHY a
       * result reads the way it does; ticking a box here never touches the
       * published run.
       */}
      <Panel title="Exclusion preview">
        <div className="space-y-3">
          <Notice tone="info">Preview only. This cannot change published results.</Notice>
          <div className="flex flex-wrap gap-x-5">
            {data.judges.map((judge) => (
              <label key={judge.judgeEmail} className="lab-check">
                <input type="checkbox" checked={excluded.has(judge.judgeEmail)} onChange={() => toggleExcluded(judge.judgeEmail)} />
                Leave out {judge.judgeName}
              </label>
            ))}
          </div>

          {previewLoading && <Loading label="Loading preview" />}
          {previewError && <Notice tone="fail">{previewError}</Notice>}

          {!previewLoading && !previewError && preview && (
            <>
              {preview.orphaned.length > 0 && (
                <Notice tone="wait">
                  Excluding these judges would leave {preview.orphaned.length} team
                  {preview.orphaned.length === 1 ? "" : "s"} with no scores at all: {preview.orphaned.join(", ")}
                </Notice>
              )}
              <SteppedTable
                resetKey={search}
                filtered={Boolean(q)}
                label="Ranking with those judges left out"
                emptyMessage="No scores recorded yet."
                columns={[
                  { header: "Team" },
                  { header: "Base rank", numeric: true },
                  { header: "Preview rank", numeric: true },
                  { header: "Move" },
                  { header: "Base avg", numeric: true },
                  { header: "Preview avg", numeric: true },
                ]}
                rows={preview.rows.filter(matches).map((row) => ({
                  id: row.teamId,
                  cells: [
                    <span key="t">
                      <strong className="block text-[var(--adm-text)]">{row.teamName}</strong>
                      {row.projectName ?? "No project"}
                    </span>,
                    <span key="b"><span className="lab-cell-label">Rank </span>{row.baseRank}</span>,
                    <span key="p"><span className="lab-cell-label">Preview </span>{row.previewRank ?? "-"}</span>,
                    <Move key="m" move={row.move} />,
                    <span key="ba"><span className="lab-cell-label">Avg </span>{row.baseAverage}</span>,
                    <span key="pa"><span className="lab-cell-label">Preview avg </span>{row.previewAverage ?? "-"}</span>,
                  ],
                }))}
              />
            </>
          )}
        </div>
      </Panel>
    </div>
  )
}

/** A table of teams, 25 at a time. */
function SteppedTable({ rows, resetKey, ...table }: ComponentProps<typeof DataTable> & { resetKey: string }) {
  const steps = useSteps(rows, resetKey)
  return (
    <>
      <DataTable {...table} rows={steps.visible} />
      <ShowMore {...steps} />
    </>
  )
}

function Move({ move }: { move: number | null }) {
  if (move === null) return <span>-</span>
  const Icon = move > 0 ? ArrowUp : move < 0 ? ArrowDown : Minus
  return (
    <span data-tone={move > 0 ? "go" : move < 0 ? "fail" : "done"} className="inline-flex items-center gap-1">
      <Icon className="h-3 w-3" aria-hidden />
      {move > 0 ? "Up" : move < 0 ? "Down" : "Same"} {move === 0 ? "" : Math.abs(move)}
    </span>
  )
}
