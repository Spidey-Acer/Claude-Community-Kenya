"use client"

/**
 * Freeze (or reopen) judging for the final run, independent of publish.
 *
 * Closing sets `judgingClosedAt`, the column the judging POST route already
 * refuses new score writes against once it is non-null (see
 * judge-events/route.ts) — the same effect publish has as its last step,
 * without publish's winner snapshot, announced-winners freeze, or results
 * emails. An organiser correcting a wrong track (or auditing a scorecard)
 * wants scores held still first, well before "publish" is the right button.
 *
 * Self-contained fetch/write, the same shape as `OnStagePanel`: one GET on
 * mount, refetch after every write, so a second admin tab's change is never
 * silently overwritten by an optimistic guess about what the server holds.
 * Reopening a published run is refused server-side (409) — this panel shows
 * that refusal as the write error rather than trying to predict it.
 */

import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { Panel } from "@/components/admin/ui/Panel"
import { useCallback, useEffect, useState } from "react"
import { Loader2, Lock, Unlock } from "lucide-react"
import { apiGet, apiSend } from "./api"
import { Notice } from "./Notice"

/** The slice of the run payload this panel reads. */
interface RunPayload {
  judgingClosedAt: string | null
}

export function CloseJudgingToggle({ runId }: { runId: string }) {
  const [closedAt, setClosedAt] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const run = await apiGet<RunPayload>(`/api/admin/impact-lab/runs/${runId}`)
      setClosedAt(run.judgingClosedAt)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load judging state")
    } finally {
      setLoading(false)
    }
  }, [runId])

  useEffect(() => {
    void load()
  }, [load])

  async function toggle() {
    const closed = closedAt !== null
    setAsking(false)
    setBusy(true)
    setError(null)
    try {
      await apiSend(`/api/admin/impact-lab/runs/${runId}`, "PATCH", { closeJudging: !closed })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to change judging state")
    } finally {
      setBusy(false)
    }
  }

  const closed = closedAt !== null

  return (
    <Panel title="Judging">
      <div className="space-y-3">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-[var(--adm-muted)]" aria-label="Loading judging state" />
        ) : (
          <div className="lab-actions justify-between">
            <span data-tone={closed ? "done" : "go"} className="text-sm">
              {closed ? "Judging closed. No new scores are accepted." : "Judging is open"}
            </span>
            <button type="button" onClick={() => setAsking(true)} disabled={busy} className="adm-btn">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : closed ? (
                <Unlock className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              {closed ? "Reopen judging" : "Close judging"}
            </button>
          </div>
        )}
        {error && <Notice tone="fail">{error}</Notice>}
      </div>
      <ConfirmDialog
        open={asking}
        title={closed ? "Reopen judging?" : "Close judging?"}
        description={
          closed
            ? "Judges can add and change scores again, so the standings can move. Nobody is emailed or told."
            : "No judge can add or change a score until judging is reopened. Nobody is emailed or told. Judging cannot be reopened once results are published."
        }
        confirmLabel={closed ? "Reopen judging" : "Close judging"}
        onCancel={() => setAsking(false)}
        onConfirm={() => void toggle()}
      />
    </Panel>
  )
}
