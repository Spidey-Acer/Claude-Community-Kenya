"use client"

/**
 * The builders' vote: set its times, watch who has voted, and read the totals.
 * It never picks a winner. A tie, a double entry or a build that should not be
 * there is the organiser's call, so each is shown and left to them.
 */

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import type { VoteAdminData, VoteAdminRow } from "@/app/api/admin/impact-lab/vote/route"
import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Field, Toggle } from "@/components/admin/ui/Field"
import { Panel } from "@/components/admin/ui/Panel"
import { nairobiWhen } from "@/lib/impact-lab/event-format"
import { apiGet, apiSend } from "./api"
import { VoteMailPanel } from "./VoteMailPanel"

/** ISO to what a datetime-local input shows, in this computer's time zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

const PHASE = { before: "Not open yet", open: "Open", closed: "Closed" } as const

export function VoteTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<VoteAdminData | null>(null)
  const [needsProof, setNeedsProof] = useState(true)
  const [closeAt, setCloseAt] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const [leavingOff, setLeavingOff] = useState<VoteAdminRow | null>(null)
  const url = `/api/admin/impact-lab/vote?cohort=${encodeURIComponent(cohort)}`

  const show = useCallback((next: VoteAdminData | null) => {
    setData(next)
    setNeedsProof(next?.needsProof ?? true)
    setCloseAt(toLocalInput(next?.closeAt ?? null))
  }, [])

  const load = useCallback(async () => {
    try {
      show(await apiGet<VoteAdminData | null>(url))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the vote")
    } finally {
      setLoading(false)
    }
  }, [url, show])

  useEffect(() => {
    void load()
  }, [load])

  async function post(body: object) {
    setBusy(true)
    setError(null)
    try {
      show(await apiSend<VoteAdminData>(url, "POST", body))
    } catch (e) {
      setError(e instanceof Error ? e.message : "That did not work")
    } finally {
      setBusy(false)
      setClosing(false)
      setLeavingOff(null)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center" role="status" aria-label="Loading">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }
  if (!data) {
    return error ? (
      <EmptyState kind="failed" message={error} onRetry={() => void load()} />
    ) : (
      <EmptyState message="This event is decided by its judges, so its builders do not vote." />
    )
  }

  const nameById = new Map(data.rows.map((row) => [row.teamId, row.name]))
  const onBallot = data.rows.filter((row) => row.onBallot)
  const noProof = data.rows.filter((row) => !row.hasProof && !row.excluded)
  const waiting = onBallot.filter((row) => !row.voted)
  const hidden = onBallot.filter((row) => row.shared !== true)
  // Before they have proof as well: both could be in the vote by the time it opens.
  const twins = data.rows.filter((row) => !row.excluded && row.sameNameAs.length > 0)
  const toCheck = data.rows.filter((row) => !row.excluded && row.linksToCheck.length > 0)
  const places = data.points.map((_, i) => ["1st", "2nd", "3rd"][i] ?? `${i + 1}th`)
  const pageHidden = data.eventStatus === "DRAFT" || data.eventStatus === "ARCHIVED"

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="lab-alert">
          <span>{error}</span>
          <button type="button" className="adm-btn" onClick={() => void load()}>
            Reload
          </button>
        </div>
      )}

      <Panel title={data.phase ? `Voting: ${PHASE[data.phase]}` : "Voting: not set up"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="lab-note">
            <strong>Opens:</strong>{" "}
            {data.entriesCloseAt
              ? `when entries close, ${nairobiWhen(data.entriesCloseAt)} Nairobi time. Change that in the Submissions tab.`
              : "when entries close. Set that time first, in the Submissions tab."}
          </p>
          <Field
            label="Closes"
            type="datetime-local"
            value={closeAt}
            onChange={(e) => setCloseAt(e.target.value)}
            help={data.closeAt ? `Saved: closes ${nairobiWhen(data.closeAt)}, Nairobi time` : undefined}
          />
        </div>
        <div className="mt-3">
          <Toggle label="Only entries with a video or link" checked={needsProof} onChange={setNeedsProof} disabled={busy} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="adm-btn"
            data-variant="primary"
            disabled={busy || !closeAt || !data.entriesCloseAt}
            onClick={() => void post({ action: "times", closeAt: new Date(closeAt).toISOString(), needsProof })}
          >
            Save
          </button>
          {data.phase === "open" && (
            <button type="button" className="adm-btn" disabled={busy} onClick={() => setClosing(true)}>
              Close voting now
            </button>
          )}
          {data.phase && !pageHidden && (
            <a className="adm-btn" href={`/vote/${cohort}`} target="_blank" rel="noopener noreferrer">
              Open the voting page
            </a>
          )}
          <button type="button" className="adm-btn" disabled={busy} onClick={() => void load()}>
            Refresh
          </button>
        </div>
        {pageHidden && <p className="lab-warn mt-3">Builders cannot open the page while this event is a draft or archived.</p>}
      </Panel>

      {data.phase && data.phase !== "closed" && !pageHidden && (
        <VoteMailPanel cohort={cohort} data={data} onSent={() => void load()} />
      )}

      <Panel title={`Result so far: ${data.ballotsIn} of ${data.ballotSize} builders voted`} flush>
        {data.tied.length > 0 && (
          <p className="lab-warn mx-3 mb-2">
            Level on points at the top: {data.tied.map((id) => nameById.get(id)).join(", ")}. They are listed by number of
            1st picks, and the final call is yours.
          </p>
        )}
        {twins.length > 0 && (
          <p className="lab-warn mx-3 mb-2">
            Maybe the same person entered twice, which would be two votes: {twins.map((row) => `${row.name} (${row.projectName}${row.onBallot ? "" : ", not in the vote yet"})`).join(", ")}. Ask them, then leave one off below.
          </p>
        )}
        <ul className="adm-rows">
          {data.rows.map((row) => (
            <li key={row.teamId} className="lab-row">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{row.projectName}</p>
                <p className="lab-note truncate">
                  {row.name} · {row.excluded ? "left off the vote" : !row.onBallot ? "not in the vote: no video or link" : row.voted ? "voted" : "has not voted"}
                </p>
                <p className="lab-note">First sent {nairobiWhen(row.firstSentAt, new Date(0))}</p>
              </div>
              {row.onBallot && (
                <p className="shrink-0 text-right">
                  <span className="font-semibold tabular-nums">{row.points} points</span>
                  <span className="lab-note block tabular-nums">
                    {row.places.map((n, i) => `${places[i]} × ${n}`).join("  ")}
                  </span>
                </p>
              )}
              <button
                type="button"
                className="adm-btn shrink-0"
                disabled={busy || !data.phase}
                aria-label={`${row.excluded ? "Put back" : "Leave off"} ${row.projectName}`}
                onClick={() =>
                  row.excluded ? void post({ action: "exclude", teamId: row.teamId, excluded: false }) : setLeavingOff(row)
                }
              >
                {row.excluded ? "Put back" : "Leave off"}
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title="Who to nudge">
        <p className="lab-note mb-2">
          <strong>No video or link yet ({noProof.length}):</strong> {noProof.map((row) => row.name).join(", ") || "nobody"}
        </p>
        <p className="lab-note">
          <strong>Not voted ({waiting.length}):</strong> {waiting.map((row) => row.name).join(", ") || "nobody"}
        </p>
        <p className="lab-note mt-2">
          <strong>In the vote, but voters see only a name ({hidden.length}):</strong>{" "}
          {hidden.map((row) => `${row.name}${row.shared === false ? " (said no)" : " (hasn't answered)"}`).join(", ") || "nobody"}
        </p>
      </Panel>

      {toCheck.length > 0 && (
        <Panel title={`Links to try yourself (${toCheck.length})`}>
          <p className="lab-note mb-2">
            These kinds of link often open only for the person who made them. Open each in a private window. If it asks you to
            sign in, voters cannot open it either.
          </p>
          <ul className="space-y-2">
            {toCheck.map((row) =>
              row.linksToCheck.map((link) => (
                <li key={`${row.teamId}-${link.label}`} className="lab-note">
                  <strong>{row.name}:</strong>{" "}
                  <a className="underline" href={link.url} target="_blank" rel="noopener noreferrer nofollow">
                    {link.label}
                  </a>
                  . {link.why}
                </li>
              ))
            )}
          </ul>
        </Panel>
      )}

      <ConfirmDialog
        open={closing}
        title="Close voting now?"
        description="Nobody can vote or change their vote after this. You can open it again by saving a later closing time."
        confirmLabel="Close voting"
        busy={busy}
        onConfirm={() => void post({ action: "close" })}
        onCancel={() => setClosing(false)}
      />
      <ConfirmDialog
        open={leavingOff !== null}
        title={`Leave ${leavingOff?.projectName ?? ""} off the vote?`}
        description="Builders stop seeing it, points it was given stop counting, and its builder cannot vote. You can put it back with its votes."
        confirmLabel="Leave it off"
        busy={busy}
        onConfirm={() => leavingOff && void post({ action: "exclude", teamId: leavingOff.teamId, excluded: true })}
        onCancel={() => setLeavingOff(null)}
      />
    </div>
  )
}
