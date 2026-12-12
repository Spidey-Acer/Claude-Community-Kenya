"use client"

import { useEffect, useRef, useState } from "react"
import { AlertTriangle, FileSpreadsheet, FileText, Loader2, Save } from "lucide-react"
import { apiGet, apiSend } from "./api"
import type { JudgingData } from "./results-shared"

type ExportStreamEvent =
  | { type: "stage"; stage: string; label: string; percent: number }
  | { type: "done"; filename: string; contentType: string; size: number; data: string }
  | { type: "error"; message: string; status: number }

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

type ExportProgressState =
  | { status: "idle" }
  | {
      status: "building"
      format: "xlsx" | "pdf"
      stage: string
      label: string
      percent: number
      startedAt: number
      lastEventAt: number
    }
  | { status: "failed"; format: "xlsx" | "pdf"; message: string }

const STALL_THRESHOLD_MS = 30_000

function CheckedInField({ cohort }: { cohort: string }) {
  const [runId, setRunId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [value, setValue] = useState("")
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const judging = await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`)
        if (cancelled) return
        setRunId(judging.finalRunId)
        if (judging.finalRunId) {
          const run = await apiGet<{ checkedInRecorded: number | null }>(
            `/api/admin/impact-lab/runs/${judging.finalRunId}`
          )
          if (!cancelled) {
            setValue(run.checkedInRecorded === null ? "" : String(run.checkedInRecorded))
          }
        }
        setLoadError(null)
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : "Could not load the door count.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  async function save() {
    if (!runId) return
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", {
        checkedInRecorded: value.trim() === "" ? null : Number(value),
      })
      setSaved(true)
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save the door count.")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-4 text-center">
        <Loader2 className="mx-auto h-4 w-4 animate-spin text-text-faint" />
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

  if (!runId) {
    return (
      <p className="text-[11px] font-body text-text-faint">
        Mark a run final to record a door count.
      </p>
    )
  }

  return (
    <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4">
      <label htmlFor="checked-in-recorded" className="block">
        <span className="text-[11px] font-body font-semibold text-text-primary">
          Checked in at the door (Luma)
        </span>
        <span className="mt-1 block text-[11px] font-body leading-relaxed text-text-dim">
          The platform&apos;s own self-service check-in under-counts a room where people
          walk in and start building without opening the site — this is the number that
          goes on public artefacts.
        </span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="checked-in-recorded"
          type="number"
          min={0}
          step={1}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setSaved(false)
          }}
          placeholder="e.g. 70"
          className="w-32 rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-3 py-1.5 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
        >
          <Save className="h-3.5 w-3.5" />
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && !saveError && (
          <span className="text-[11px] font-body text-green-primary">Saved.</span>
        )}
        {saveError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {saveError}
          </span>
        )}
      </div>
    </div>
  )
}

export function ExportPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [state, setState] = useState<ExportProgressState>({ status: "idle" })
  const [now, setNow] = useState(() => Date.now())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let cancelled = false
    apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`)
      .then((status) => {
        if (!cancelled) setPublished(status.published)
      })
      .catch(() => {
        if (!cancelled) setPublished(null)
      })
    return () => {
      cancelled = true
    }
  }, [cohort])

  useEffect(() => {
    if (state.status !== "building") return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [state.status])

  useEffect(() => () => abortRef.current?.abort(), [])

  async function download(format: "xlsx" | "pdf") {
    const startedAt = Date.now()
    setState({ status: "building", format, stage: "loading", label: "Starting…", percent: 0, startedAt, lastEventAt: startedAt })
    setNow(startedAt)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const res = await fetch(
        `/api/admin/impact-lab/results/export/stream?cohort=${cohort}&format=${format}`,
        { signal: controller.signal }
      )
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null)
        throw new Error(
          (body && typeof body.error === "string" && body.error) ||
            `Could not build the ${format === "xlsx" ? "Excel workbook" : "PDF"}.`
        )
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let carry = ""
      let settled = false

      while (!settled) {
        const { value, done } = await reader.read()
        if (done) break
        carry += decoder.decode(value, { stream: true })

        let newlineAt = carry.indexOf("\n")
        while (newlineAt !== -1) {
          const line = carry.slice(0, newlineAt)
          carry = carry.slice(newlineAt + 1)
          newlineAt = carry.indexOf("\n")
          if (line.trim() === "") continue

          const event = JSON.parse(line) as ExportStreamEvent
          if (event.type === "stage") {
            setState((prev) =>
              prev.status === "building"
                ? { ...prev, stage: event.stage, label: event.label, percent: event.percent, lastEventAt: Date.now() }
                : prev
            )
          } else if (event.type === "done") {
            settled = true
            const blob = new Blob([base64ToBytes(event.data)], { type: event.contentType })
            const url = URL.createObjectURL(blob)
            const link = document.createElement("a")
            link.href = url
            link.download = event.filename
            document.body.appendChild(link)
            link.click()
            link.remove()
            URL.revokeObjectURL(url)
            setState({ status: "idle" })
          } else {
            settled = true
            throw new Error(event.message)
          }
        }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return
      setState({
        status: "failed",
        format,
        message: e instanceof Error ? e.message : "Could not build that export.",
      })
    } finally {
      abortRef.current = null
    }
  }

  const building = state.status === "building" ? state.format : null

  const exports = [
    {
      format: "xlsx",
      label: "Excel workbook",
      description:
        "Five sheets — Results, Submissions, Judging detail, Participants, Summary. The working record: sortable, filterable, complete.",
      Icon: FileSpreadsheet,
      accentClass: "text-green-primary",
    },
    {
      format: "pdf",
      label: "PDF record",
      description:
        "Cover, winners, full ranking, then a page per team with its submission and every judge's feedback. A4, made for print.",
      Icon: FileText,
      accentClass: "text-cyan",
    },
  ] as const

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">Export the record</h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          The complete results of the event in one file — what every team built, how it was
          judged, and who won. Generated fresh on each download; nothing is stored.
        </p>
      </div>

      <CheckedInField cohort={cohort} />

      <div className="grid gap-3 sm:grid-cols-2">
        {exports.map(({ format, label, description, Icon, accentClass }) => {
          const isBuilding = building === format
          return (
            <button
              key={format}
              type="button"
              onClick={() => void download(format)}
              disabled={building !== null}
              className="group flex items-start gap-3 rounded-lg border border-border-default bg-bg-secondary p-4 text-left transition-colors hover:border-border-hover hover:bg-bg-card disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBuilding ? (
                <Loader2 className={`mt-0.5 h-5 w-5 shrink-0 animate-spin ${accentClass}`} aria-hidden />
              ) : (
                <Icon
                  className={`mt-0.5 h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 ${accentClass}`}
                  aria-hidden
                />
              )}
              <span>
                <span className="block text-[12px] font-body font-semibold text-text-primary">
                  {isBuilding ? `Building ${format === "xlsx" ? "Excel" : "PDF"}…` : label}
                </span>
                <span className="mt-1 block text-[11px] font-body leading-relaxed text-text-dim">
                  {description}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {state.status === "building" && (
        <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4" role="status">
          <div className="flex items-center justify-between gap-3 text-[11px] font-body text-text-primary">
            <span className="truncate">{state.label}</span>
            <span className="shrink-0 text-text-dim">{state.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
            <div
              className="h-full rounded-full bg-cyan transition-[width] duration-300"
              style={{ width: `${state.percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-3 text-[10px] font-body text-text-faint">
            <span>Elapsed {Math.max(0, Math.round((now - state.startedAt) / 1000))}s</span>
            {now - state.lastEventAt > STALL_THRESHOLD_MS && (
              <span className="flex items-center gap-1 text-amber">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                No progress for {Math.round((now - state.lastEventAt) / 1000)}s — may have stalled.
              </span>
            )}
          </div>
        </div>
      )}

      {state.status === "failed" && (
        <p role="alert" className="text-[11px] font-body text-red">
          {state.message}
        </p>
      )}

      <div className="space-y-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber">
        <p>
          {published
            ? "Ranks in both files show the announced placing (the panel's deliberated podium) and the raw score order side by side, each labelled — the two disagree by design."
            : "Results are not published yet, so both files rank by raw score order only, and say so."}
        </p>
        <p>
          Teams no judge reached are marked &quot;scored from written submission&quot; wherever
          their scores appear — they submitted on time and did not miss anything.
        </p>
      </div>

      <p className="flex items-start gap-2 text-[11px] font-body text-text-dim">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red" aria-hidden />
        <span>
          Both files contain every participant&apos;s name and email. Share them deliberately.
        </span>
      </p>
    </div>
  )
}
