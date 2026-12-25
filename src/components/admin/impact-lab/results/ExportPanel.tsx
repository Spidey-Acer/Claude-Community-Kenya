"use client"

import { useEffect, useRef, useState } from "react"
import { AlertTriangle, FileSpreadsheet, FileText, Loader2 } from "lucide-react"
import { apiGet } from "../api"
import { CheckedInField } from "./CheckedInField"

/**
 * Section: export the complete record — an Excel workbook and a PDF, built
 * on request and streamed to the browser (never written to disk or a
 * bucket; both files carry every participant's name and email).
 *
 * Checks the publish endpoint only to phrase the copy honestly: after
 * publication the exports carry the announced placings alongside the raw
 * score order; before it, there is only score order and the files say so.
 */
/** One line of `export/stream/route.ts`'s newline-delimited JSON body. */
type ExportStreamEvent =
  | { type: "stage"; stage: string; label: string; percent: number }
  | { type: "done"; filename: string; contentType: string; size: number; data: string }
  | { type: "error"; message: string; status: number }

/**
 * Base64 (as the `done` frame carries the file) to raw bytes, for `Blob`.
 * Backed by an explicit `ArrayBuffer` (not the `Uint8Array` constructor's
 * default `ArrayBufferLike`) — `Blob`'s parts type stopped accepting the
 * wider type once the DOM lib started distinguishing it from
 * `SharedArrayBuffer`.
 */
function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/**
 * Export progress, one format at a time. `idle` between downloads; `failed`
 * keeps the format so its button (not the other one) shows the error state.
 * `lastEventAt` is what the stall warning below watches — a stage that never
 * changes is not itself a failure (a big cohort's analysis phase can go
 * quiet for several seconds between LLM calls), but a bar that has not moved
 * in a very long time is the exact "waiting there as a fool" this panel
 * exists to end.
 */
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

export function ExportPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [state, setState] = useState<ExportProgressState>({ status: "idle" })
  // A tick purely to re-render the elapsed-time and stall-warning display
  // while a build is in flight; the state above already carries every fact,
  // this just forces the clock on screen to move between stage events.
  const [now, setNow] = useState(() => Date.now())
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    let cancelled = false
    apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`)
      .then((status) => {
        if (!cancelled) setPublished(status.published)
      })
      // The downloads work either way — an unknown status only softens the copy.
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

  // Cancels an in-flight build if the operator navigates away — the server
  // side finds out via the aborted connection and stops paying for the LLM
  // calls `generateTeamAnalyses` was mid-way through.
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
      accentClass: "text-[var(--adm-go)]",
    },
    {
      format: "pdf",
      label: "PDF record",
      description:
        "Cover, winners, full ranking, then a page per team with its submission and every judge's feedback. A4, made for print.",
      Icon: FileText,
      accentClass: "text-[var(--adm-info)]",
    },
  ] as const

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">Export the record</h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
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
              className="group flex items-start gap-3 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4 text-left transition-colors hover:border-[var(--adm-line-strong)] hover:bg-[var(--adm-l1)] disabled:cursor-not-allowed disabled:opacity-60"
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
                <span className="block text-[13px] font-mono font-semibold text-[var(--adm-text)]">
                  {isBuilding ? `Building ${format === "xlsx" ? "Excel" : "PDF"}…` : label}
                </span>
                <span className="mt-1 block text-[13px] font-mono leading-relaxed text-[var(--adm-text-2)]">
                  {description}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      {state.status === "building" && (
        <div className="space-y-2 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4" role="status">
          <div className="flex items-center justify-between gap-3 text-[13px] font-mono text-[var(--adm-text)]">
            <span className="truncate">{state.label}</span>
            <span className="shrink-0 text-[var(--adm-text-2)]">{state.percent}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--adm-l3)]">
            <div
              className="h-full rounded-full bg-[color-mix(in_srgb,var(--adm-info)_16%,transparent)] transition-[width] duration-300"
              style={{ width: `${state.percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-3 text-[13px] font-mono text-[var(--adm-muted)]">
            <span>Elapsed {Math.max(0, Math.round((now - state.startedAt) / 1000))}s</span>
            {now - state.lastEventAt > STALL_THRESHOLD_MS && (
              <span className="flex items-center gap-1 text-[var(--adm-wait)]">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                No progress for {Math.round((now - state.lastEventAt) / 1000)}s — may have stalled.
              </span>
            )}
          </div>
        </div>
      )}

      {state.status === "failed" && (
        <p role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
          {state.message}
        </p>
      )}

      <div className="space-y-2 rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-wait)]">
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

      <p className="flex items-start gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--adm-fail)]" aria-hidden />
        <span>
          Both files contain every participant&apos;s name and email. Share them deliberately.
        </span>
      </p>
    </div>
  )
}
