"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Eye, Loader2, Send } from "lucide-react"
import { apiGet, apiSend } from "./api"
import type { JudgingData, PreviewEmailData } from "./results-shared"
import { UsSelect } from "@/components/uistacks/UsSelect";

interface PreviewEmailOption {
  teamId: string
  teamName: string
  projectName: string
}

export function PreviewEmailPanel({
  cohort,
  announcementMode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  announcementMode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  announcedTrackWinnerIds: string[]
}) {
  const [teams, setTeams] = useState<PreviewEmailOption[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedTeamId, setSelectedTeamId] = useState("")
  const [preview, setPreview] = useState<PreviewEmailData | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [previewError, setPreviewError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`)
        if (cancelled) return
        const submitted = data.teams
          .filter((t) => t.submission !== null)
          .map((t) => ({
            teamId: t.teamId,
            teamName: t.teamName,
            projectName: t.submission?.projectName ?? t.teamName,
          }))
        setTeams(submitted)
        setLoadError(null)
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "Failed to load teams")
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  useEffect(() => {
    if (selectedTeamId !== "") void loadPreview(selectedTeamId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcedTeamIds.join(","), announcedTrackWinnerIds.join(","), announcementMode])

  async function loadPreview(teamId: string) {
    setSelectedTeamId(teamId)
    setPreview(null)
    setPreviewError(null)
    if (teamId === "") return
    setLoadingPreview(true)
    try {
      const data = await apiGet<PreviewEmailData>(
        `/api/admin/impact-lab/results/preview-email?cohort=${cohort}&teamId=${encodeURIComponent(teamId)}` +
          `&announcementMode=${announcementMode}` +
          (announcedTeamIds.length > 0
            ? `&announced=${encodeURIComponent(announcedTeamIds.join(","))}`
            : "") +
          (announcementMode === "champion" && announcedTrackWinnerIds.length > 0
            ? `&announcedTrackWinnerIds=${encodeURIComponent(announcedTrackWinnerIds.join(","))}`
            : "")
      )
      setPreview(data)
    } catch (e) {
      setPreviewError(e instanceof Error ? e.message : "Could not render a preview for that team.")
    } finally {
      setLoadingPreview(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">
          Preview a team&apos;s email
        </h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          Renders the exact email one team will receive — same template, same numbers — so you
          can check it before any of them go out. Nothing on this screen sends mail.
        </p>
      </div>

      {loadError && (
        <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
          {loadError}
        </div>
      )}

      <label className="block max-w-md">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">Team</span>
        <UsSelect
          value={selectedTeamId}
          onChange={(e) => void loadPreview(e.target.value)}
          className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
        >
          <option value="">— pick a team —</option>
          {(teams ?? []).map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.teamName} — {t.projectName}
            </option>
          ))}
        </UsSelect>
      </label>

      {loadingPreview && (
        <div className="p-8 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
        </div>
      )}

      {previewError && (
        <div
          role="alert"
          className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red"
        >
          {previewError}
        </div>
      )}

      {preview && (
        <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
          {!preview.published && (
            <div
              role="status"
              className="flex items-start gap-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Computed from current data, including the winners selected above;
                publishing will freeze exactly this.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5 shrink-0 text-cyan" />
            <p className="text-[11px] font-body text-text-dim">
              Subject: <span className="text-text-primary">{preview.subject}</span>
            </p>
          </div>
          <p className="text-[11px] font-body text-text-dim">
            <span className="font-semibold text-green-primary">{preview.recipientCount}</span>{" "}
            recipient{preview.recipientCount === 1 ? "" : "s"} on {preview.teamName} —{" "}
            {preview.projectName}
          </p>

          <iframe
            title={`Email preview — ${preview.projectName}`}
            srcDoc={preview.html}
            sandbox=""
            className="h-[640px] w-full rounded border border-border-default bg-bg-primary"
          />
        </div>
      )}
    </div>
  )
}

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

  async function sendNext() {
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
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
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

  if (!published) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        Publish results above to unlock the send panel.
      </p>
    )
  }

  const remaining = counts ? counts.queued + counts.failed : 0

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-body font-semibold text-text-primary">Send results email</h2>
        <p className="mt-1 text-[11px] font-body text-text-dim">
          Sends the standalone results email — winners and each team&apos;s own scorecard — to
          every published recipient. Resumable: a repeat press only reaches whoever is still
          unsent.
        </p>
      </div>

      <div
        role="alert"
        className="flex items-start gap-2 rounded border border-amber/30 bg-amber/10 p-3 text-[11px] font-body text-amber"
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
            { label: "Queued", value: counts.queued, color: "var(--text-dim)" },
            { label: "Sent", value: counts.sent, color: "var(--green-primary)" },
            { label: "Failed", value: counts.failed, color: "var(--red)" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded border border-border-default bg-bg-secondary p-3 text-center"
            >
              <p className="text-lg font-body font-bold" style={{ color: stat.color }}>
                {stat.value}
              </p>
              <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void sendNext()}
          disabled={sending || remaining === 0}
          className="flex items-center gap-2 rounded border border-green-primary/40 bg-green-primary/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-green-primary transition-colors hover:bg-green-primary/20 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? "Sending…" : "Send next 25"}
        </button>
        {remaining === 0 && counts && (
          <span className="text-[11px] font-body text-green-primary">Everyone has been sent.</span>
        )}
        {lastResult && (
          <span className="text-[11px] font-body text-text-dim">
            Last batch: {lastResult.sent} sent, {lastResult.failed} failed, {lastResult.remaining}{" "}
            remaining.
          </span>
        )}
        {sendError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {sendError}
          </span>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border-default bg-bg-secondary p-4">
        <label className="block max-w-sm">
          <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
            Send to one address first
          </span>
          <div className="mt-1 flex gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={testSending || testEmail.trim() === ""}
              className="shrink-0 rounded border border-cyan/40 bg-cyan/10 px-3 py-1.5 text-[11px] font-body uppercase tracking-wider text-cyan transition-colors hover:bg-cyan/20 disabled:opacity-40"
            >
              {testSending ? "Sending…" : "Send test"}
            </button>
          </div>
        </label>
        {testResult && <p className="text-[11px] font-body text-green-primary">{testResult}</p>}
        {testError && (
          <p role="alert" className="text-[11px] font-body text-red">
            {testError}
          </p>
        )}
      </div>
    </div>
  )
}
