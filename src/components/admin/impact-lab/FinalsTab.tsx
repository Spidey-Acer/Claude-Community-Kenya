"use client"

/**
 * The finals desk: getting a short-entry night ready, cutting the typed
 * entries to a shortlist, running the pitch order, and spotting a tie.
 *
 * One tab because one person works it top to bottom through the evening. The
 * stage and the clock are written through the endpoints the judges' screens
 * already read, so putting someone up here opens them on every judge's phone.
 */

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import type { FinalsData, FinalsRow } from "@/app/api/admin/impact-lab/finals/route"
import { clockLabel } from "@/lib/impact-lab/event-format"
import { nextFinalist } from "@/lib/impact-lab/finals"
import { apiGet, apiSend } from "./api"

const PANEL = "space-y-3 rounded-lg border border-[#1e1e1e] bg-[#0d0d0d] p-4"
const LEGEND = "text-[10px] font-mono uppercase tracking-wider text-[#888]"
const TEXT = "text-[12px] font-mono text-[#aaa]"
const BUTTON =
  "min-h-9 rounded border border-[#333] bg-[#111] px-3 py-1.5 text-[11px] font-mono text-[#ccc] hover:bg-[#1a1a1a] disabled:opacity-40"
const PRIMARY =
  "min-h-9 rounded border border-[#00ff41]/40 bg-[#00ff41]/10 px-3 py-1.5 text-[11px] font-mono text-[#00ff41] hover:bg-[#00ff41]/20 disabled:opacity-40"
const WARNING = "rounded border border-[#ffb000]/40 bg-[#ffb000]/10 p-3 text-[11px] font-mono text-[#ffb000]"

export function FinalsTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<FinalsData | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const query = `cohort=${encodeURIComponent(cohort)}`

  const show = useCallback((next: FinalsData | null) => {
    setData(next)
    // A locked list is the truth; before that, tick whoever the scores suggest.
    setChosen(new Set(next ? (next.order.length > 0 ? next.order : next.suggested) : []))
  }, [])

  const load = useCallback(async () => {
    try {
      show(await apiGet<FinalsData | null>(`/api/admin/impact-lab/finals?${query}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the finals")
    } finally {
      setLoading(false)
    }
  }, [query, show])

  useEffect(() => {
    void load()
  }, [load])

  async function act(work: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work")
    } finally {
      setBusy(false)
    }
  }

  const post = (body: object) =>
    act(async () => show(await apiSend<FinalsData>(`/api/admin/impact-lab/finals?${query}`, "POST", body)))

  const putOnStage = (runId: string, teamId: string | null) =>
    act(async () => {
      // Clear the last pitch's clock first, so the next person never walks up
      // to someone else's countdown.
      await apiSend(`/api/impact-lab/pitch-timer?${query}`, "DELETE")
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", { onStage: { teamId } })
      await load()
    })

  const startClock = (seconds: number) =>
    act(async () => {
      await apiSend(`/api/impact-lab/pitch-timer?${query}`, "POST", { seconds })
    })

  if (loading) return <Loader2 className="mx-auto h-5 w-5 animate-spin text-[#555]" />

  const errorBox = error && (
    <div role="alert" className="rounded border border-[#ff3333]/30 bg-[#ff3333]/10 p-3 text-[11px] font-mono text-[#ff6666]">
      {error}{" "}
      <button type="button" onClick={() => void load()} className="underline">
        Reload
      </button>
    </div>
  )
  if (!data) {
    return errorBox || <p className={TEXT}>Everyone pitches at this event, so there is no shortlist to run.</p>
  }

  const byId = new Map(data.rows.map((row) => [row.teamId, row]))
  const entered = data.rows.filter((row) => row.projectName !== null)
  const thin = entered.filter((row) => row.judgeCount < data.judgeCount)
  const isLocked = data.order.length > 0
  const onList = new Set(data.order)
  const listChanged = chosen.size !== onList.size || [...chosen].some((id) => !onList.has(id))
  const next = nextFinalist(data.order, data.onStageTeamId)
  const onStage = data.onStageTeamId ? byId.get(data.onStageTeamId) : undefined

  return (
    <div className="space-y-4">
      {errorBox}

      <section className={PANEL} aria-label="Before the night">
        <p className={LEGEND}>Entry form</p>
        <p className={TEXT}>
          Event code for the screen in the room:{" "}
          <span className="text-lg font-bold tracking-[0.3em] text-[#00ff41]">{data.eventCode}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <a href={`/enter/${cohort}`} target="_blank" rel="noopener noreferrer" className={BUTTON}>
            Open the entry form
          </a>
          <a href={`/judge/sheet?${query}`} target="_blank" rel="noopener noreferrer" className={BUTTON}>
            Printable score sheet
          </a>
          <a href={`/judge/stage?${query}`} target="_blank" rel="noopener noreferrer" className={BUTTON}>
            Stage screen
          </a>
        </div>
        {data.eventStatus !== "LIVE" && (
          <p className={WARNING}>
            This event is {data.eventStatus.toLowerCase()}, so nobody can send an entry. Launch it from the Events tab
            when you are ready.
          </p>
        )}
        {!data.runId && (
          <div className="space-y-2">
            <p className={TEXT}>
              Set this up now to add the closing time (Submissions tab) and the judges&apos; names (Runs tab) before anyone
              enters. It stays hidden until the event is launched.
            </p>
            <button type="button" disabled={busy} onClick={() => void post({ action: "open" })} className={PRIMARY}>
              Set up judging
            </button>
          </div>
        )}
      </section>

      {isLocked && data.runId && (
        <section className={PANEL} aria-label="On stage">
          <p className={LEGEND}>On stage</p>
          <p className="text-base font-mono text-[#e0e0e0]">
            {onStage ? `${onStage.name}${onStage.projectName ? `, ${onStage.projectName}` : ""}` : "Nobody yet"}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !next}
              onClick={() => next && void putOnStage(data.runId as string, next)}
              className={PRIMARY}
            >
              {next ? `Next: ${byId.get(next)?.name ?? "finalist"}` : "Everyone has pitched"}
            </button>
            <button
              type="button"
              disabled={busy || !onStage}
              onClick={() => void startClock(data.pitchSeconds)}
              className={PRIMARY}
            >
              Start {clockLabel(data.pitchSeconds)}
            </button>
            <button
              type="button"
              disabled={busy || !onStage}
              onClick={() => void putOnStage(data.runId as string, null)}
              className={BUTTON}
            >
              Clear the stage
            </button>
          </div>
          <ol className="space-y-1">
            {data.order.map((id, index) => {
              const row = byId.get(id)
              return (
                <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#1a1a1a] py-1.5">
                  <span className="w-6 text-right text-[11px] font-mono text-[#888]">{index + 1}</span>
                  <span className={`text-[13px] font-mono ${id === data.onStageTeamId ? "text-[#00ff41]" : "text-[#e0e0e0]"}`}>
                    {row?.name ?? "No longer in this event"}
                  </span>
                  <span className="text-[11px] font-mono text-[#888]">
                    {row?.average ?? "No score"} · {row?.judgesSinceLock ?? 0} of {data.judgeCount} judges saved since the
                    list was made
                  </span>
                  <button
                    type="button"
                    disabled={busy || !row}
                    onClick={() => void putOnStage(data.runId as string, id)}
                    className={`${BUTTON} ml-auto`}
                  >
                    Put on stage
                  </button>
                </li>
              )
            })}
          </ol>
          {data.tied.length > 0 && (
            <p className={WARNING}>
              Level at the top: {data.tied.map((id) => byId.get(id)?.name ?? id).join(", ")}. The room decides between them.
            </p>
          )}
        </section>
      )}

      <section className={PANEL} aria-label="Shortlist">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={LEGEND}>
            {entered.length} entries · {data.judgeCount} judges scoring · {chosen.size} picked
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void act(load)} className={BUTTON}>
              Refresh scores
            </button>
            {isLocked && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Clear the shortlist and the pitch order? Scores are kept.")) void post({ action: "clear" })
                }}
                className={BUTTON}
              >
                Clear the shortlist
              </button>
            )}
            <button
              type="button"
              disabled={busy || chosen.size === 0 || (isLocked && !listChanged)}
              onClick={() => void post({ action: "lock", teamIds: [...chosen] })}
              className={PRIMARY}
            >
              {isLocked ? "Save the changed list" : `Make the shortlist (${chosen.size})`}
            </button>
          </div>
        </div>

        {thin.length > 0 && data.judgeCount > 0 && (
          <p className={WARNING}>
            {thin.length} {thin.length === 1 ? "entry has" : "entries have"} not been scored by every judge. A score from
            one judge is not fair beside a score from {data.judgeCount}, so finish those first.
          </p>
        )}
        {!isLocked && data.suggested.length > data.finalistCount && (
          <p className={WARNING}>
            {data.suggested.length} people are picked, not {data.finalistCount}, because several are level on the last
            place. Untick some, or let them all pitch.
          </p>
        )}

        {entered.length === 0 ? (
          <p className={TEXT}>No entries yet.</p>
        ) : (
          <ul>
            {entered.map((row) => (
              <EntryRow
                key={row.teamId}
                row={row}
                judgeCount={data.judgeCount}
                checked={chosen.has(row.teamId)}
                onToggle={() =>
                  setChosen((prev) => {
                    const nextSet = new Set(prev)
                    if (!nextSet.delete(row.teamId)) nextSet.add(row.teamId)
                    return nextSet
                  })
                }
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function EntryRow({
  row,
  judgeCount,
  checked,
  onToggle,
}: {
  row: FinalsRow
  judgeCount: number
  checked: boolean
  onToggle: () => void
}) {
  return (
    <li className="border-t border-[#1a1a1a]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
        <label className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-3 text-[13px] font-mono text-[#e0e0e0]">
          <input type="checkbox" checked={checked} onChange={onToggle} className="h-4 w-4 shrink-0 accent-[#00ff41]" />
          <span className="w-12 shrink-0 text-right tabular-nums text-[#00ff41]">{row.average ?? "–"}</span>
          <span className="min-w-0 break-words">
            {row.name} <span className="text-[#888]">{row.projectName}</span>
          </span>
        </label>
        <span className={`text-[11px] font-mono ${row.judgeCount < judgeCount ? "text-[#ffb000]" : "text-[#888]"}`}>
          {row.judgeCount} of {judgeCount} judges
        </span>
        {row.editCode && (
          <details className="text-[11px] font-mono text-[#888]">
            <summary className="cursor-pointer">Edit code</summary>
            <span className="tracking-widest text-[#e0e0e0]">{row.editCode}</span>
          </details>
        )}
      </div>
    </li>
  )
}
