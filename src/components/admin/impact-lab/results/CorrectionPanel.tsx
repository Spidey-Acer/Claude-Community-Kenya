"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { apiGet, apiSend } from "../api"
import { JudgingData, EventTrack, loadEventTracks, teamOptionLabel, AnnouncementSelection } from "./shared"
import { AnnouncementSelector } from "./AnnouncementSelector"
import { AnnouncementHeadlines } from "./AnnouncementHeadlines"

/** What `/results/correct`'s GET returns for one side of the current-vs-proposed comparison. */
interface AnnouncementView {
  announcementMode: "podium" | "tracks" | "champion"
  overall: { rank: number; teamId: string; projectName: string }[]
  trackWinners: { track: string; teamId: string; projectName: string; basis: string }[]
}

function announcementSummary(view: AnnouncementView, nameById: Map<string, string>): {
  label: string
  lines: string[]
} {
  if (view.announcementMode === "tracks") {
    return {
      label: "One winner per track",
      lines: view.trackWinners.map((w) => `${w.track}: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
    }
  }
  if (view.announcementMode === "champion") {
    return {
      label: "Champion + track winners",
      lines: [
        ...view.overall.map((w) => `Champion: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
        ...view.trackWinners.map((w) => `${w.track}: ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
      ],
    }
  }
  return {
    label: "Overall podium",
    lines: view.overall.map((w) => `#${w.rank} ${w.projectName} (${nameById.get(w.teamId) ?? w.teamId})`),
  }
}

/**
 * Section: correct an already-published result. Visible only once
 * `publish/route.ts` has actually published a run — a run with nothing
 * published has nothing to correct, and `correct/route.ts` itself refuses
 * with `NOT_PUBLISHED` for the same reason.
 *
 * Deliberately built on the same `AnnouncementSelector` `PublishPanel` uses —
 * a correction is "pick the right winners again", not a different kind of
 * decision, and two separate pickers is exactly how a publish screen and a
 * correction screen could quietly disagree about what "tracks mode" means.
 *
 * States plainly, on screen and every time: this rewrites the results pages
 * and share cards, and sends no email. The 85 emails already sent for the
 * wrong announcement stay sent — nobody gets a second one.
 */
export function CorrectionPanel({ cohort }: { cohort: string }) {
  const [published, setPublished] = useState<boolean | null>(null)
  const [judging, setJudging] = useState<JudgingData | null>(null)
  const [tracks, setTracks] = useState<EventTrack[]>([])
  const [current, setCurrent] = useState<AnnouncementView | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selection, setSelection] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })
  const [proposed, setProposed] = useState<AnnouncementView | null>(null)

  const [confirmText, setConfirmText] = useState("")
  const [correcting, setCorrecting] = useState(false)
  const [correctError, setCorrectError] = useState<string | null>(null)
  const [correctedAt, setCorrectedAt] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [status, judgingData, eventTracks] = await Promise.all([
        apiGet<{ published: boolean }>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`),
        loadEventTracks(cohort),
      ])
      setPublished(status.published)
      setJudging(judgingData)
      setTracks(eventTracks)
      if (status.published) {
        const view = await apiGet<{ current: AnnouncementView; proposed: AnnouncementView | null }>(
          `/api/admin/impact-lab/results/correct?cohort=${cohort}`
        )
        setCurrent(view.current)
      } else {
        setCurrent(null)
      }
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load the published result")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const nameById = useMemo(
    () => new Map((judging?.teams ?? []).map((t) => [t.teamId, teamOptionLabel(t)])),
    [judging]
  )
  const eligibleWinners = useMemo(() => {
    if (!judging) return []
    const scoredTeamIds = new Set(judging.standings.map((s) => s.teamId))
    return judging.teams.filter((t) => t.submission !== null && scoredTeamIds.has(t.teamId))
  }, [judging])

  // The proposed preview comes from the server (same `buildSnapshot` path
  // `correct/route.ts`'s POST commits with) rather than being computed again
  // here — one function decides what an announcement produces, not two.
  useEffect(() => {
    let cancelled = false
    async function loadProposal() {
      if (selection.announcedTeamIds.length === 0) {
        setProposed(null)
        return
      }
      try {
        const data = await apiGet<{ current: AnnouncementView; proposed: AnnouncementView | null }>(
          `/api/admin/impact-lab/results/correct?cohort=${cohort}` +
            `&announcedTeamIds=${encodeURIComponent(selection.announcedTeamIds.join(","))}` +
            `&announcementMode=${selection.mode}` +
            (selection.mode === "champion"
              ? `&announcedTrackWinnerIds=${encodeURIComponent(selection.announcedTrackWinnerIds.join(","))}`
              : "")
        )
        if (!cancelled) setProposed(data.proposed)
      } catch {
        if (!cancelled) setProposed(null)
      }
    }
    void loadProposal()
    return () => {
      cancelled = true
    }
  }, [cohort, selection.mode, selection.announcedTeamIds, selection.announcedTrackWinnerIds])

  async function correct() {
    setCorrecting(true)
    setCorrectError(null)
    try {
      const result = await apiSend<{ publishedAt: string }>(
        "/api/admin/impact-lab/results/correct",
        "POST",
        {
          cohort,
          announcedTeamIds: selection.announcedTeamIds,
          announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
          announcementMode: selection.mode,
          confirmPodium: selection.confirmPodium,
          confirm: confirmText,
        }
      )
      setCorrectedAt(result.publishedAt)
      setConfirmText("")
      await load()
    } catch (e) {
      setCorrectError(e instanceof Error ? e.message : "Could not correct results.")
    } finally {
      setCorrecting(false)
    }
  }

  if (loading) {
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

  // Nothing to correct until something has actually been published.
  if (!published || !current) {
    return (
      <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
        Publish results above to unlock corrections.
      </p>
    )
  }

  const disabledReason =
    selection.announcedTeamIds.length === 0
      ? "Pick at least one announced winner."
      : confirmText !== "CORRECT"
        ? "Type CORRECT to confirm."
        : null

  const currentSummary = announcementSummary(current, nameById)
  const proposedSummary = proposed ? announcementSummary(proposed, nameById) : null

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">
          Correct a published result
        </h2>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
          Rewrites the results pages and share cards to say what the panel actually announced.
          It sends no email — the recipients already sent keep their mail exactly as it was,
          and nobody receives a second one. Use this only to fix a wrong announcement, not to
          re-run publish.
        </p>
      </div>

      <div className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] p-3">
        <p className="text-[13px] font-mono text-[var(--adm-muted)]">
          Currently announced — {currentSummary.label}
        </p>
        <ul className="mt-1 space-y-0.5">
          {currentSummary.lines.length === 0 ? (
            <li className="text-[13px] font-mono text-[var(--adm-muted)]">Nothing announced (score order only).</li>
          ) : (
            currentSummary.lines.map((line) => (
              <li key={line} className="text-[13px] font-mono text-[var(--adm-text)]">
                {line}
              </li>
            ))
          )}
        </ul>
      </div>

      <AnnouncementSelector eligibleTeams={eligibleWinners} tracks={tracks} onChange={setSelection} />

      {proposedSummary && (
        <div className="rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-3">
          <p className="text-[13px] font-mono text-[var(--adm-wait)]">
            Proposed — {proposedSummary.label}
          </p>
          <ul className="mt-1 space-y-0.5">
            {proposedSummary.lines.map((line) => (
              <li key={line} className="text-[13px] font-mono text-[var(--adm-text)]">
                {line}
              </li>
            ))}
          </ul>
        </div>
      )}

      <AnnouncementHeadlines
        cohort={cohort}
        mode={selection.mode}
        announcedTeamIds={selection.announcedTeamIds}
        announcedTrackWinnerIds={selection.announcedTrackWinnerIds}
      />

      <label className="block max-w-xs">
        <span className="text-[13px] font-mono text-[var(--adm-muted)]">
          Type CORRECT to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="CORRECT"
          className="adm-input mt-1"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void correct()}
          disabled={disabledReason !== null || correcting}
          className="adm-btn"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {correcting ? "Correcting…" : "Correct results"}
        </button>
        {disabledReason && (
          <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{disabledReason}</span>
        )}
        {correctError && (
          <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
            {correctError}
          </span>
        )}
        {correctedAt && !correctError && (
          <span className="text-[13px] font-mono text-[var(--adm-go)]">
            Corrected — results pages and share cards now reflect this. No email was sent.
          </span>
        )}
      </div>
    </div>
  )
}

// ─── Team reviews ───────────────────────────────────────────────────────────
