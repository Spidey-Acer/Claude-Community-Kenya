"use client"

import { ConfirmDialog } from "@/components/admin/ui/ConfirmDialog"
import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Loader2, Send } from "lucide-react"
import { apiGet, apiSend } from "../api"

interface NotifyCounts {
  queued: number
  sent: number
  failed: number
}

interface NotifyResult {
  sent: number
  failed: number
  remaining: number
}

/**
 * Section: send the results email. Only meaningful once results are
 * published, which it checks independently (the same endpoint PublishPanel
 * checks) rather than sharing PublishPanel's internal state — that keeps this
 * section appendable without touching the two above it.
 *
 * Resumable by construction: "Send next 25" always asks the server for
 * whichever rows are still unsent, never a specific set — see the route's own
 * doc comment for why that means a repeat press (after a partial failure, a
 * timeout, or just clearing the whole cohort in batches) can only ever move
 * `remaining` toward zero, never mail the same person twice.
 */
export function NotifyPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [counts, setCounts] = useState<NotifyCounts | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<NotifyResult | null>(null)

  const [testEmail, setTestEmail] = useState("")
  const [testSending, setTestSending] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testError, setTestError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [status, notifyCounts] = await Promise.all([
        apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        apiGet<NotifyCounts>(`/api/admin/impact-lab/results/notify?cohort=${cohort}`),
      ])
      setPublished(status.published)
      setCounts(notifyCounts)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load send status.")
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const [asking, setAsking] = useState(false)

  async function sendNext() {
    setAsking(false)
    setSending(true)
    setSendError(null)
    try {
      const result = await apiSend<NotifyResult>("/api/admin/impact-lab/results/notify", "POST", {
        cohort,
      })
      setLastResult(result)
      await load()
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Could not send.")
    } finally {
      setSending(false)
    }
  }

  async function sendTest() {
    setTestSending(true)
    setTestError(null)
    setTestResult(null)
    try {
      const result = await apiSend<NotifyResult>("/api/admin/impact-lab/results/notify", "POST", {
        cohort,
        testEmail,
      })
      setTestResult(
        result.sent > 0 ? `Sent to ${testEmail}.` : "Could not send — check the address and try again."
      )
    } catch (e) {
      setTestError(e instanceof Error ? e.message : "Could not send test email.")
    } finally {
      setTestSending(false)
    }
  }

  if (published === null && !loadError) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {loadError}
      </div>
    )
  }

  if (!published) {
    return (
      <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
        Publish results above to unlock the send panel.
      </p>
    )
  }

  const remaining = counts ? counts.queued + counts.failed : 0

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">Send results email</h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
          Sends the standalone results email — winners and each team&apos;s own scorecard — to
          every published recipient. Resumable: a repeat press only reaches whoever is still
          unsent.
        </p>
      </div>

      <div
        role="alert"
        className="flex items-start gap-2 rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-wait)]"
      >
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Resend allows 100 emails per day. There{" "}
          {counts
            ? `${counts.queued + counts.sent + counts.failed === 1 ? "is" : "are"} ${
                counts.queued + counts.sent + counts.failed
              } recipient${counts.queued + counts.sent + counts.failed === 1 ? "" : "s"}`
            : "are this run's recipients"}
          {counts && counts.queued + counts.sent + counts.failed > 100
            ? " — more than one day's quota, so the send has to run over two days."
            : " — one clean run fits, a repeated run may not."}{" "}
          Test sends below count against that same 100.
        </span>
      </div>

      {counts && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Queued", value: counts.queued, color: "var(--adm-text-2)" },
            { label: "Sent", value: counts.sent, color: "var(--adm-go)" },
            { label: "Failed", value: counts.failed, color: "var(--adm-fail)" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] p-3 text-center"
            >
              <p className="text-lg font-mono font-bold" style={{ color: stat.color }}>
                {stat.value}
              </p>
              <p className="text-[13px] font-mono text-[var(--adm-muted)]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setAsking(true)}
          disabled={sending || remaining === 0}
          className="adm-btn" data-variant="primary"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? "Sending…" : "Send next 25"}
        </button>
        {remaining === 0 && counts && (
          <span className="text-[13px] font-mono text-[var(--adm-go)]">Everyone has been sent.</span>
        )}
        {lastResult && (
          <span className="text-[13px] font-mono text-[var(--adm-text-2)]">
            Last batch: {lastResult.sent} sent, {lastResult.failed} failed, {lastResult.remaining}{" "}
            remaining.
          </span>
        )}
        {sendError && (
          <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
            {sendError}
          </span>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4">
        <label className="block max-w-sm">
          <span className="text-[13px] font-mono text-[var(--adm-muted)]">
            Send to one address first
          </span>
          <div className="mt-1 flex gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@example.com"
              className="adm-input"
            />
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={testSending || testEmail.trim() === ""}
              className="adm-btn shrink-0"
            >
              {testSending ? "Sending…" : "Send test"}
            </button>
          </div>
        </label>
        {testResult && <p className="text-[13px] font-mono text-[var(--adm-go)]">{testResult}</p>}
        {testError && (
          <p role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
            {testError}
          </p>
        )}
      </div>
      <ConfirmDialog
        open={asking}
        title="Send result emails?"
        description={`The next batch of queued participants of ${cohort} (${counts?.queued ?? "all still"} waiting) is emailed their results. A sent email cannot be recalled.`}
        confirmLabel="Send emails"
        onCancel={() => setAsking(false)}
        onConfirm={() => void sendNext()}
      />
    </div>
  )
}

// ─── Export ───────────────────────────────────────────────────────────────
