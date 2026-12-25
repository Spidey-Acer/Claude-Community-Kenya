"use client"

import { useEffect, useState } from "react"
import { AlertTriangle, Eye, Loader2 } from "lucide-react"
import { apiGet } from "../api"
import { JudgingData } from "./shared"

interface PreviewEmailOption {
  teamId: string
  teamName: string
  projectName: string
}

export interface PreviewEmailData {
  html: string
  subject: string
  teamName: string
  projectName: string
  recipientCount: number
  /** Whether this was read off the frozen post-publish snapshot, or computed live. */
  published: boolean
  /**
   * The one-line sentence this team's email actually says — "Runner-up — 3rd
   * overall.", "Winner of the Kilimo track." — read straight off the same
   * `Placement` the email renders from. See `announcementHeadline` on the
   * server for why this exists: Impact Lab 02's wrong podium was caught two
   * days later by reading the PDF, not before the click that sent it.
   */
  headline: string
}

/**
 * Section: preview a team's real results email before any of them go out.
 *
 * Sits between publish and send, in that order on screen, because that is
 * the order it is meant to be used in: check a real email renders correctly,
 * then publish (or, if already published, spot-check before pressing send
 * below).
 *
 * The server route this calls builds the HTML with the exact
 * `impactLabResultsEmail()` template the batch send uses — no second
 * renderer — so what is shown here cannot drift from what actually goes
 * out. It only ever reads; nothing is sent and nothing is written.
 */
export function PreviewEmailPanel({
  cohort,
  announcementMode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  announcementMode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  /** Only meaningful in "champion" mode — `[]` in every other mode. */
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

  // Re-render whenever the announced winners OR the announcement mode
  // change: a preview showing a placing (or a podium/tracks/champion shape)
  // the organiser has since altered is worse than no preview.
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
        // The announced winners are part of what the email says — they decide
        // the overall placing AND which team leads each track. Sending them,
        // together with the announcement mode, means a pre-publish preview
        // renders what publishing would actually produce, rather than the
        // score-only (always-podium) ranking the panel overrode.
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
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">
          Preview a team&apos;s email
        </h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
          Renders the exact email one team will receive — same template, same numbers — so you
          can check it before any of them go out. Nothing on this screen sends mail.
        </p>
      </div>

      {loadError && (
        <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
          {loadError}
        </div>
      )}

      <label className="block max-w-md">
        <span className="text-[13px] font-mono text-[var(--adm-muted)]">Team</span>
        <select
          value={selectedTeamId}
          onChange={(e) => void loadPreview(e.target.value)}
          className="adm-input mt-1"
        >
          <option value="">— pick a team —</option>
          {(teams ?? []).map((t) => (
            <option key={t.teamId} value={t.teamId}>
              {t.teamName} — {t.projectName}
            </option>
          ))}
        </select>
      </label>

      {loadingPreview && (
        <div className="p-8 text-center">
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
        </div>
      )}

      {previewError && (
        <div
          role="alert"
          className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]"
        >
          {previewError}
        </div>
      )}

      {preview && (
        <div className="space-y-3 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4">
          {!preview.published && (
            <div
              role="status"
              className="flex items-start gap-2 rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-wait)]"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Computed from current data, including the winners selected above;
                publishing will freeze exactly this.
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Eye className="h-3.5 w-3.5 shrink-0 text-[var(--adm-info)]" />
            <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
              Subject: <span className="text-[var(--adm-text)]">{preview.subject}</span>
            </p>
          </div>
          <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
            <span className="font-semibold text-[var(--adm-go)]">{preview.recipientCount}</span>{" "}
            recipient{preview.recipientCount === 1 ? "" : "s"} on {preview.teamName} —{" "}
            {preview.projectName}
          </p>

          <iframe
            title={`Email preview — ${preview.projectName}`}
            srcDoc={preview.html}
            sandbox=""
            className="h-[640px] w-full rounded border border-[var(--adm-line)] bg-[var(--adm-ground)]"
          />
        </div>
      )}
    </div>
  )
}

// ─── Notify ───────────────────────────────────────────────────────────────
