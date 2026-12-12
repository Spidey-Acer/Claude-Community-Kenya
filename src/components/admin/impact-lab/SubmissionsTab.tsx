"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Download, AlertTriangle, ExternalLink } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { UsSelect } from "@/components/uistacks/UsSelect";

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
  /** On the final run, but its team was dissolved by a rematch. */
  teamMissing: boolean
}

interface MissingTeam {
  teamId: string
  teamName: string
  members: string[]
}

interface SubmissionsData {
  finalRunId: string | null
  closeAt: string | null
  teamCount: number
  staleRunIds: string[]
  submissions: AdminSubmission[]
  missing: MissingTeam[]
}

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
  const [deadline, setDeadline] = useState("")
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiGet<SubmissionsData>(
        `/api/admin/impact-lab/submissions?cohort=${cohort}`
      )
      setData(res)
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

  async function saveDeadline() {
    if (!data?.finalRunId) return
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${data.finalRunId}`, "PATCH", {
        submissionsCloseAt: deadline ? new Date(deadline).toISOString() : null,
      })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save the deadline")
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update status")
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
        {error ?? "No data"}
      </div>
    )
  }

  const forRun = data.submissions.filter((s) => !s.isStale)

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-2 bg-red/10 border border-red/30 rounded text-[11px] font-body text-red">
          {error}
        </div>
      )}

      {data.staleRunIds.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 p-2 bg-amber/10 border border-amber/30 rounded text-[11px] font-body text-amber"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {data.submissions.filter((s) => s.isStale).length} submission(s) belong to an
            earlier final run and are detached from the teams currently published. Re-marking
            a run final does not move submissions — check before judging. These submissions
            are excluded from the judging CSV download; the teams that made them need to
            resubmit or be re-added before judging.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3 p-4 bg-bg-secondary border border-border-default rounded-lg">
        <div>
          <div className="text-xl font-body font-bold text-green-primary">
            {forRun.length}
            <span className="text-text-faint"> / {data.teamCount}</span>
          </div>
          <div className="text-[10px] font-body text-text-faint uppercase tracking-wider">
            teams submitted
          </div>
        </div>

        <div>
          <label
            htmlFor="submissions-deadline"
            className="block text-[10px] font-body text-text-faint mb-1 uppercase"
          >
            Submissions close
          </label>
          <div className="flex items-center gap-2">
            <input
              id="submissions-deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="bg-bg-card border border-border-default rounded px-2 py-1.5 text-xs font-body text-text-primary"
            />
            <button
              onClick={saveDeadline}
              disabled={busy || !data.finalRunId}
              className="px-3 py-1.5 bg-bg-card hover:bg-bg-elevated border border-border-hover rounded text-[11px] font-body text-text-dim disabled:opacity-40"
            >
              Save
            </button>
          </div>
          <p className="mt-1 text-[10px] font-body text-text-faint">
            Blank means open with no deadline.
          </p>
        </div>

        <a
          href={`/api/admin/impact-lab/submissions/export?cohort=${cohort}`}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-bg-elevated hover:bg-bg-elevated border border-border-default rounded text-[11px] font-body text-text-dim"
        >
          <Download className="h-3 w-3" /> Download CSV
        </a>
      </div>

      {data.missing.length > 0 && (
        <div className="p-4 bg-bg-secondary border border-border-default rounded-lg">
          <p className="text-[10px] font-body text-text-faint uppercase tracking-wider mb-2">
            Not yet submitted ({data.missing.length})
          </p>
          <ul className="space-y-1">
            {data.missing.map((m) => (
              <li key={m.teamId} className="text-[11px] font-body text-text-dim">
                <span className="text-text-primary">{m.teamName}</span>
                <span className="text-text-faint"> — {m.members.join(", ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="bg-bg-secondary border border-border-default rounded-lg overflow-hidden">
        {data.submissions.length === 0 ? (
          <p className="p-8 text-center text-sm font-body text-text-faint">
            No submissions yet
          </p>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead>
              <tr className="border-b border-border-default">
                {["Team", "Project", "Track", "Links", "Status", "Updated", ""].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[10px] font-body font-semibold text-text-faint uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {data.submissions.map((s) => (
                <tr key={s.id} className="hover:bg-bg-card align-top">
                  <td className="px-4 py-3 text-[11px] font-body text-text-primary">
                    {s.teamName}
                    {s.isStale && (
                      <span className="ml-1.5 text-[9px] uppercase text-amber">stale</span>
                    )}
                    {s.teamMissing && (
                      <span
                        className="ml-1.5 text-[9px] uppercase text-red"
                        title="A rematch dissolved this team. The submission is kept as a record but will not be judged."
                      >
                        team dissolved
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-[11px] font-body text-text-primary">{s.projectName}</div>
                    <div className="text-[10px] font-body text-text-dim">{s.pitch}</div>
                  </td>
                  <td className="px-4 py-3 text-[10px] font-body text-text-dim">{s.track}</td>
                  <td className="px-4 py-3 space-y-0.5">
                    {[
                      ["repo", s.repoUrl],
                      ["demo", s.demoUrl],
                      ["video", s.videoUrl],
                      ["slides", s.slidesUrl],
                    ]
                      .filter(([, url]) => Boolean(url))
                      .map(([label, url]) => (
                        <a
                          key={label}
                          href={url as string}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[10px] font-body text-cyan hover:underline"
                        >
                          {label} <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ))}
                  </td>
                  <td className="px-4 py-3">
                    <UsSelect
                      aria-label={`Status for ${s.teamName}`}
                      value={s.status}
                      disabled={busy || s.isStale}
                      onChange={(e) => setStatus(s.id, e.target.value)}
                      className="bg-bg-card border border-border-default rounded px-1.5 py-1 text-[10px] font-body text-text-primary disabled:opacity-40"
                    >
                      {["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"].map((v) => (
                        <option key={v} value={v}>
                          {v.toLowerCase().replace("_", " ")}
                        </option>
                      ))}
                    </UsSelect>
                    {s.isStale && (
                      <p className="mt-1 text-[9px] font-body text-amber">
                        excluded from CSV
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[10px] font-body text-text-faint">
                    {new Date(s.updatedAt).toLocaleString()}
                    <div className="text-[9px] text-text-faint">{s.lastEditedByEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                      aria-expanded={expanded === s.id}
                      className="text-[10px] font-body text-text-dim hover:text-text-dim"
                    >
                      {expanded === s.id ? "hide" : "detail"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {expanded &&
        (() => {
          const s = data.submissions.find((x) => x.id === expanded)
          if (!s) return null
          return (
            <div className="p-4 bg-bg-secondary border border-border-default rounded-lg space-y-3">
              <p className="text-[10px] font-body text-text-faint uppercase tracking-wider">
                {s.teamName} — {s.projectName}
              </p>
              {[
                ["Problem", s.problemTackled],
                ["What it does", s.description],
                ["Works vs mocked", s.worksVsMocked],
                ["How they used Claude", s.claudeUsage],
              ].map(([label, body]) => (
                <div key={label}>
                  <p className="text-[10px] font-body text-text-faint uppercase">{label}</p>
                  <p className="text-[11px] font-mono leading-relaxed text-text-secondary whitespace-pre-wrap">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          )
        })()}
    </div>
  )
}
