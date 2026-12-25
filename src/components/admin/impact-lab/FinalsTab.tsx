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
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import type { FinalsData, FinalsRow } from "@/app/api/admin/impact-lab/finals/route"
import { clockLabel } from "@/lib/impact-lab/event-format"
import { nextFinalist } from "@/lib/impact-lab/finals"
import { apiGet, apiSend } from "./api"
import { PitchClock } from "./PitchClock"

const STEP = 25

export function FinalsTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<FinalsData | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [shown, setShown] = useState(STEP)
  const [clearing, setClearing] = useState(false)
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

  if (loading) {
    return (
      <div className="p-8 text-center" role="status" aria-label="Loading">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  const errorBox = error && (
    <div role="alert" className="lab-alert">
      <span>{error}</span>
      <button type="button" className="adm-btn" onClick={() => void load()}>
        Reload
      </button>
    </div>
  )
  if (!data) {
    return error ? (
      <EmptyState kind="failed" message={error} onRetry={() => void load()} />
    ) : (
      <EmptyState message="Everyone pitches at this event, so there is no shortlist to run." />
    )
  }

  const byId = new Map(data.rows.map((row) => [row.teamId, row]))
  const entered = data.rows.filter((row) => row.projectName !== null)
  const needle = search.trim().toLowerCase()
  const found = needle
    ? entered.filter((row) => `${row.name} ${row.projectName}`.toLowerCase().includes(needle))
    : entered
  const thin = entered.filter((row) => row.judgeCount < data.judgeCount)
  const isLocked = data.order.length > 0
  const onList = new Set(data.order)
  const listChanged = chosen.size !== onList.size || [...chosen].some((id) => !onList.has(id))
  const next = nextFinalist(data.order, data.onStageTeamId)
  const onStage = data.onStageTeamId ? byId.get(data.onStageTeamId) : undefined

  return (
    <div className="space-y-4">
      {errorBox}

      {isLocked && data.runId && (
        <Panel title="On stage">
          <div className="lab-stage">
            <div className="min-w-0">
              <p className="lab-stage-name">{onStage ? onStage.name : "Nobody yet"}</p>
              {onStage?.projectName && <p className="lab-stage-project">{onStage.projectName}</p>}
            </div>
            <PitchClock cohort={cohort} seconds={data.pitchSeconds} />
          </div>
          <div className="lab-stage-actions">
            <button
              type="button"
              disabled={busy || !next}
              onClick={() => next && void putOnStage(data.runId as string, next)}
              className="adm-btn"
              data-variant="primary"
            >
              {next ? `Next: ${byId.get(next)?.name ?? "finalist"}` : "Everyone has pitched"}
            </button>
            <button
              type="button"
              disabled={busy || !onStage}
              onClick={() => void startClock(data.pitchSeconds)}
              className="adm-btn"
            >
              Start {clockLabel(data.pitchSeconds)}
            </button>
            <button
              type="button"
              disabled={busy || !onStage}
              onClick={() => void putOnStage(data.runId as string, null)}
              className="adm-btn"
            >
              Clear the stage
            </button>
          </div>
        </Panel>
      )}

      {isLocked && data.runId && (
        <Panel title="Pitch order" flush>
          {data.tied.length > 0 && (
            <p className="lab-warn mx-3 mb-2">
              Level at the top: {data.tied.map((id) => byId.get(id)?.name ?? id).join(", ")}. The room decides between them.
            </p>
          )}
          <ol className="adm-rows">
            {data.order.map((id, index) => {
              const row = byId.get(id)
              const up = id === data.onStageTeamId
              return (
                <li key={id} className="lab-row" aria-current={up ? "true" : undefined}>
                  <span className="adm-row-end">{index + 1}</span>
                  <div className="adm-row-main">
                    <span className="adm-row-title">{row?.name ?? "No longer in this event"}</span>
                    <span className="adm-row-sub">
                      {up ? "On stage now. " : ""}
                      {row?.average ?? "No score"} · {row?.judgesSinceLock ?? 0} of {data.judgeCount} judges saved since
                      the list was made
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !row}
                    onClick={() => void putOnStage(data.runId as string, id)}
                    className="adm-btn"
                  >
                    Put on stage
                  </button>
                </li>
              )
            })}
          </ol>
        </Panel>
      )}

      <Panel title="Shortlist" flush>
        <div className="space-y-3 px-3 pb-3">
          <p className="lab-note">
            {entered.length} {entered.length === 1 ? "entry" : "entries"} · {data.judgeCount} judges scoring ·{" "}
            {chosen.size} picked
          </p>
          <div className="lab-actions">
            <button
              type="button"
              disabled={busy || chosen.size === 0 || (isLocked && !listChanged)}
              onClick={() => void post({ action: "lock", teamIds: [...chosen] })}
              className="adm-btn"
              data-variant="primary"
            >
              {isLocked ? "Save the changed list" : `Make the shortlist (${chosen.size})`}
            </button>
            <button type="button" disabled={busy} onClick={() => void act(load)} className="adm-btn">
              Refresh scores
            </button>
            {isLocked && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setClearing(true)}
                className="adm-btn"
                data-variant="danger"
              >
                Clear the shortlist
              </button>
            )}
          </div>
          {thin.length > 0 && data.judgeCount > 0 && (
            <p className="lab-warn">
              {thin.length} {thin.length === 1 ? "entry has" : "entries have"} not been scored by every judge. A score
              from one judge is not fair beside a score from {data.judgeCount}, so finish those first.
            </p>
          )}
          {!isLocked && data.suggested.length > data.finalistCount && (
            <p className="lab-warn">
              {data.suggested.length} people are picked, not {data.finalistCount}, because several are level on the last
              place. Untick some, or let them all pitch.
            </p>
          )}
          {entered.length > 0 && (
            <FilterBar
              search={search}
              onSearch={(v) => {
                setSearch(v)
                setShown(STEP)
              }}
              placeholder="Search name or project"
              onClear={() => setSearch("")}
            />
          )}
        </div>

        {entered.length === 0 ? (
          <EmptyState message="No entries yet." />
        ) : found.length === 0 ? (
          <EmptyState kind="nomatch" message="Nothing matches. Try part of a name." />
        ) : (
          <ul className="adm-rows border-t border-[var(--adm-line)]">
            {found.slice(0, shown).map((row) => (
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
        {found.length > shown && (
          <div className="p-3">
            <button type="button" className="adm-btn w-full" onClick={() => setShown((n) => n + STEP)}>
              Show more ({found.length - shown} left)
            </button>
          </div>
        )}
      </Panel>

      <Panel title="Before the night">
        <div className="space-y-3">
          <p className="lab-note">
            Event code for the screen in the room: <span className="lab-code">{data.eventCode}</span>
          </p>
          <div className="lab-actions">
            <a href={`/enter/${cohort}`} target="_blank" rel="noopener noreferrer" className="adm-btn">
              Open the entry form
            </a>
            <a href={`/judge/sheet?${query}`} target="_blank" rel="noopener noreferrer" className="adm-btn">
              Printable score sheet
            </a>
            <a href={`/judge/stage?${query}`} target="_blank" rel="noopener noreferrer" className="adm-btn">
              Stage screen
            </a>
          </div>
          {data.eventStatus !== "LIVE" && (
            <p className="lab-warn">
              This event is {data.eventStatus.toLowerCase()}, so nobody can send an entry. Launch it from the Events tab
              when you are ready.
            </p>
          )}
          {!data.runId && (
            <>
              <p className="lab-note">
                Set this up now to add the closing time (Submissions tab) and the judges&apos; names (Runs tab) before
                anyone enters. It stays hidden until the event is launched.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void post({ action: "open" })}
                className="adm-btn"
                data-variant="primary"
              >
                Set up judging
              </button>
            </>
          )}
        </div>
      </Panel>

      <ConfirmDialog
        open={clearing}
        title="Clear the shortlist"
        description="This clears the shortlist and the pitch order. Scores are kept."
        confirmLabel="Clear the shortlist"
        danger
        busy={busy}
        onConfirm={() => {
          setClearing(false)
          void post({ action: "clear" })
        }}
        onCancel={() => setClearing(false)}
      />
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
    <li className="lab-row">
      <label className="lab-pick">
        <input type="checkbox" checked={checked} onChange={onToggle} />
        <span className="adm-row-end">{row.average ?? "–"}</span>
        <span className="adm-row-main">
          <span className="adm-row-title">{row.name}</span>
          <span className="adm-row-sub">{row.projectName}</span>
          <span className="adm-row-sub" data-tone={row.judgeCount < judgeCount ? "wait" : undefined}>
            {row.judgeCount} of {judgeCount} judges
          </span>
        </span>
      </label>
      {row.editCode && (
        <details className="lab-editcode">
          <summary>Edit code</summary>
          <span>{row.editCode}</span>
        </details>
      )}
    </li>
  )
}
