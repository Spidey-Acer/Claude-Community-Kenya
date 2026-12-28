"use client"

import { labTime } from "./labDate"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, Download, ExternalLink } from "lucide-react"
import { DataTable } from "@/components/admin/ui/DataTable"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Field } from "@/components/admin/ui/Field"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { RecordLayout } from "@/components/admin/ui/RecordLayout"
import { StatusBadge } from "@/components/admin/ui/StatusBadge"
import { Toast, type ToastMessage } from "@/components/admin/ui/Toast"
import { apiGet, apiSend } from "./api"
import { Loading, Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"

interface AdminSubmission {
  id: string
  runId: string
  teamId: string
  teamName: string
  projectName: string
  pitch: string
  description: string
  worksVsMocked: string
  claudeUsage: string
  track: string
  problemTackled: string
  repoUrl: string
  demoUrl: string | null
  videoUrl: string | null
  slidesUrl: string | null
  screenshotUrl: string | null
  status: string
  lastEditedByEmail: string
  updatedAt: string
  isStale: boolean
}

interface MissingTeam {
  teamId: string
  teamName: string
  members: string[]
}

interface SubmissionsData {
  finalRunId: string | null
  openAt: string | null
  closeAt: string | null
  teamCount: number
  staleRunIds: string[]
  submissions: AdminSubmission[]
  missing: MissingTeam[]
}

const STATUSES = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"]
const statusLabel = (v: string) => v.charAt(0) + v.slice(1).toLowerCase().replace("_", " ")

const linksOf = (s: AdminSubmission) =>
  [
    ["Repo", s.repoUrl],
    ["Demo", s.demoUrl],
    ["Video", s.videoUrl],
    ["Slides", s.slidesUrl],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]))

/** ISO → the value a datetime-local input expects, in the browser's zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function SubmissionsTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<SubmissionsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [opening, setOpening] = useState("")
  const [deadline, setDeadline] = useState("")
  const [expanded, setExpanded] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [status, setStatusFilter] = useState("")
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const dismiss = useCallback(() => setToast(null), [])

  const load = useCallback(async () => {
    try {
      const res = await apiGet<SubmissionsData>(
        `/api/admin/impact-lab/submissions?cohort=${cohort}`
      )
      setData(res)
      setOpening(toLocalInput(res.openAt))
      setDeadline(toLocalInput(res.closeAt))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load submissions")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  async function saveTimes() {
    if (!data?.finalRunId) return
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${data.finalRunId}`, "PATCH", {
        submissionsOpenAt: opening ? new Date(opening).toISOString() : null,
        submissionsCloseAt: deadline ? new Date(deadline).toISOString() : null,
      })
      await load()
      setToast({ tone: "go", text: "Times saved" })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save the times")
    } finally {
      setBusy(false)
    }
  }

  async function setStatus(id: string, status: string) {
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/submissions/${id}`, "PATCH", { status })
      await load()
      setToast({ tone: "go", text: "Status saved" })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status")
    } finally {
      setBusy(false)
    }
  }

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (data?.submissions ?? []).filter(
      (s) => (!status || s.status === status) && (!q || `${s.teamName} ${s.projectName} ${s.track}`.toLowerCase().includes(q))
    )
  }, [data, search, status])
  const steps = useSteps(shown, `${status} ${search}`)

  if (loading) return <Loading label="Loading submissions" />
  if (!data) {
    return <EmptyState kind="failed" message={error ?? "No data"} onRetry={() => void load()} />
  }

  const forRun = data.submissions.filter((s) => !s.isStale)
  const open = data.submissions.find((s) => s.id === expanded)

  const statusSelect = (s: AdminSubmission) => (
    <select
      aria-label={`Status for ${s.teamName}`}
      value={s.status}
      disabled={busy || s.isStale}
      onChange={(e) => setStatus(s.id, e.target.value)}
      className="adm-input"
    >
      {STATUSES.map((v) => (
        <option key={v} value={v}>
          {statusLabel(v)}
        </option>
      ))}
    </select>
  )

  const links = (s: AdminSubmission) => (
    <span className="lab-actions">
      {linksOf(s).map(([label, url]) => (
        <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="adm-link">
          {label} <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      ))}
    </span>
  )

  if (open) {
    return (
      <div className="space-y-4">
        <button type="button" className="adm-btn" onClick={() => setExpanded(null)}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> All submissions
        </button>
        {error && <Notice tone="fail">{error}</Notice>}
        <RecordLayout
          summary={
            <Panel title={open.teamName}>
              <div className="space-y-3">
                <p className="font-mono text-sm text-[var(--adm-text)]">{open.projectName}</p>
                <p className="lab-meta">
                  <StatusBadge status={open.status} />
                  <span>{open.track}</span>
                </p>
                {statusSelect(open)}
                {open.isStale && <Notice tone="wait">Earlier final run: excluded from the CSV.</Notice>}
                {links(open)}
                <p className="text-[13px] text-[var(--adm-muted)]">
                  Updated {labTime(open.updatedAt)} by {open.lastEditedByEmail}
                </p>
              </div>
            </Panel>
          }
        >
          <div className="lab-stack">
            {[
              ["Pitch", open.pitch],
              ["Problem", open.problemTackled],
              ["What it does", open.description],
              ["Works vs mocked", open.worksVsMocked],
              ["How they used Claude", open.claudeUsage],
            ].map(([label, body]) => (
              <Panel key={label} title={label}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--adm-text-2)] [overflow-wrap:anywhere]">{body}</p>
              </Panel>
            ))}
          </div>
        </RecordLayout>
        <Toast message={toast} onDismiss={dismiss} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {error && <Notice tone="fail">{error}</Notice>}

      {data.staleRunIds.length > 0 && (
        <Notice tone="wait">
          {data.submissions.filter((s) => s.isStale).length} submission(s) belong to an earlier final run and are
          detached from the teams currently published. Re-marking a run final does not move submissions, so check
          before judging. These submissions are excluded from the judging CSV download; the teams that made them
          need to resubmit or be re-added before judging.
        </Notice>
      )}

      <Panel title="Opening and closing">
        <div className="space-y-3">
          <p className="lab-meta">
            <span className="lab-count">{forRun.length}</span>
            <span>of {data.teamCount} teams submitted</span>
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 md:max-w-xs">
              <Field
                label="Entries open"
                type="datetime-local"
                value={opening}
                onChange={(e) => setOpening(e.target.value)}
                help="Short entry form only. Blank means open."
              />
            </div>
            <div className="min-w-0 flex-1 md:max-w-xs">
              <Field
                label="Submissions close"
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                help="Blank means open with no deadline."
              />
            </div>
            <button type="button" onClick={saveTimes} disabled={busy || !data.finalRunId} className="adm-btn mb-6">
              Save
            </button>
          </div>
          <a href={`/api/admin/impact-lab/submissions/export?cohort=${cohort}`} className="adm-btn">
            <Download className="h-4 w-4" aria-hidden /> Download CSV
          </a>
        </div>
      </Panel>

      {data.missing.length > 0 && (
        <Panel title={`Not yet submitted (${data.missing.length})`}>
          <details className="lab-fold">
            <summary>Show the teams and their members</summary>
            <ul className="space-y-2">
              {data.missing.map((m) => (
                <li key={m.teamId} className="text-sm text-[var(--adm-text-2)]">
                  <span className="text-[var(--adm-text)]">{m.teamName}</span>
                  <span className="text-[var(--adm-muted)]">: {m.members.join(", ")}</span>
                </li>
              ))}
            </ul>
          </details>
        </Panel>
      )}

      {data.submissions.length > 0 && (
        <FilterBar
          search={search}
          onSearch={setSearch}
          placeholder="Team, project or track"
          chips={status ? [{ id: "status", label: statusLabel(status), onRemove: () => setStatusFilter("") }] : []}
          onClear={() => {
            setSearch("")
            setStatusFilter("")
          }}
        >
          <select aria-label="Status" value={status} onChange={(e) => setStatusFilter(e.target.value)} className="adm-input !w-auto">
            <option value="">Any status</option>
            {STATUSES.map((v) => (
              <option key={v} value={v}>
                {statusLabel(v)}
              </option>
            ))}
          </select>
        </FilterBar>
      )}
      <p className="lab-meta" aria-live="polite">
        <span>{shown.length} of {data.submissions.length} submissions</span>
      </p>

      <Panel title="Submissions" flush>
        <DataTable
          label="Submissions"
          emptyMessage="No submissions yet."
          filtered={Boolean(search || status)}
          columns={[{ header: "Project" }, { header: "Track" }, { header: "Links" }, { header: "Status" }, { header: "Updated", hideOnPhone: true }, { header: "Open" }]}
          rows={steps.visible.map((s) => ({
            id: s.id,
            cells: [
              <div key="p">
                <strong className="block text-[var(--adm-text)]">{s.projectName}</strong>
                <span className="block text-[13px] text-[var(--adm-muted)]">
                  {s.teamName}
                  {s.isStale && <span data-tone="wait"> · earlier run, excluded from CSV</span>}
                </span>
                <span className="block text-[13px]">{s.pitch}</span>
              </div>,
              s.track,
              links(s),
              <div key="st" className="min-w-[10rem]">{statusSelect(s)}</div>,
              labTime(s.updatedAt),
              <button key="o" type="button" className="adm-btn" onClick={() => setExpanded(s.id)} aria-label={`Read ${s.projectName}`}>
                Read
              </button>,
            ],
          }))}
        />
      </Panel>
      <ShowMore {...steps} />
      <Toast message={toast} onDismiss={dismiss} />
    </div>
  )
}
