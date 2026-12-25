"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { AlertTriangle, CheckCircle2, Loader2, Send, Trophy } from "lucide-react"
import { apiGet, apiSend } from "../api"
import { buildRanking, buildTrackWinners, toPublicRanking, type ResultsInput } from "@/lib/impact-lab/results"
import type { ReadinessAck } from "@/lib/impact-lab/publish-readiness"
import { JudgingData, PublishStatus, PublishResponse, EMPTY_RESULTS_INPUT_EXTRAS, EventTrack, loadEventTracks, AnnouncementSelection } from "./shared"
import { AnnouncementSelector } from "./AnnouncementSelector"
import { AnnouncementHeadlines } from "./AnnouncementHeadlines"
import { ReadinessView, ReadinessPanel } from "./ReadinessPanel"

export function PublishPanel({
  cohort,
  onAnnouncementChange,
}: {
  cohort: string
  /** Lifted so `PreviewEmailPanel` can preview exactly this selection. */
  onAnnouncementChange: (selection: AnnouncementSelection) => void
}) {
  const [judging, setJudging] = useState<JudgingData | null>(null)
  const [tracks, setTracks] = useState<EventTrack[]>([])
  const [publishStatus, setPublishStatus] = useState<PublishStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [selection, setSelection] = useState<AnnouncementSelection>({
    mode: "podium",
    announcedTeamIds: [],
    announcedTrackWinnerIds: [],
    confirmPodium: false,
  })

  const [confirmText, setConfirmText] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  // Off by default: publishing a team nobody judged is a deliberate choice,
  // never something an organiser drifts into by not reading the warning.
  const [allowUnscored, setAllowUnscored] = useState(false)
  // Each readiness block an organiser chooses to publish through. Off by
  // default for the same reason as `allowUnscored`.
  const [acks, setAcks] = useState<Record<ReadinessAck, boolean>>({
    confirmNoWinners: false,
    acknowledgeUnderJudged: false,
    acknowledgeTies: false,
  })
  const [readiness, setReadiness] = useState<ReadinessView | null>(null)
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [judgingData, status, eventTracks] = await Promise.all([
        apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`),
        apiGet<PublishStatus>(`/api/admin/impact-lab/results/publish?cohort=${cohort}`),
        loadEventTracks(cohort),
      ])
      setJudging(judgingData)
      setPublishStatus(status)
      setTracks(eventTracks)
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to load results")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  const submittedTeams = useMemo(
    () => judging?.teams.filter((t) => t.submission !== null) ?? [],
    [judging]
  )
  const scoredTeamIds = useMemo(
    () => new Set(judging?.standings.map((s) => s.teamId) ?? []),
    [judging]
  )
  const unscoredSubmitted = useMemo(
    () => submittedTeams.filter((t) => !scoredTeamIds.has(t.teamId)),
    [submittedTeams, scoredTeamIds]
  )
  // Only a team the panel actually scored can sensibly be announced as a winner.
  const eligibleWinners = useMemo(
    () => submittedTeams.filter((t) => scoredTeamIds.has(t.teamId)),
    [submittedTeams, scoredTeamIds]
  )
  const announcedTeamIds = selection.announcedTeamIds

  // The server's dry run: every pre-publish check, the card text and the
  // recipient count. Rerun (debounced) whenever anything that changes the
  // outcome changes. The recipient count used to be estimated here and
  // printed beside a hard-coded "93"; it now comes only from the server.
  const finalRunId = judging?.finalRunId ?? null
  useEffect(() => {
    if (!finalRunId || publishStatus?.published) return
    let cancelled = false
    setChecking(true)
    const timer = setTimeout(async () => {
      try {
        const result = await apiSend<{ readiness: ReadinessView }>(
          "/api/admin/impact-lab/results/publish",
          "POST",
          {
            cohort,
            dryRun: true,
            announcedTeamIds: selection.announcedTeamIds,
            announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
            announcementMode: selection.mode,
            confirmPodium: selection.confirmPodium,
            allowUnscored,
            ...acks,
          }
        )
        if (!cancelled) {
          setReadiness(result.readiness)
          setCheckError(null)
        }
      } catch (e) {
        if (!cancelled) setCheckError(e instanceof Error ? e.message : "Check failed")
      } finally {
        if (!cancelled) setChecking(false)
      }
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [cohort, finalRunId, publishStatus?.published, selection, allowUnscored, acks])

  function handleSelectionChange(next: AnnouncementSelection) {
    setSelection(next)
    onAnnouncementChange(next)
  }

  const preview = useMemo(() => {
    if (!judging) return null
    const teamsMeta = new Map<string, { projectName: string; track: string }>()
    for (const t of submittedTeams) {
      if (!t.submission) continue
      // The track comes from the server, resolved from how the matcher
      // partitioned the team. Parsing the team name here put every team in
      // "Unassigned" and previewed a single track winner for the whole event.
      teamsMeta.set(t.teamId, { projectName: t.submission.projectName, track: t.track })
    }
    const input: ResultsInput = {
      ...EMPTY_RESULTS_INPUT_EXTRAS,
      announcementMode: selection.mode,
      announcedTeamIds,
      announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
      standings: judging.standings,
      teams: teamsMeta,
    }
    const ranking = buildRanking(input)
    // Same union `buildSnapshot` itself uses for champion mode (champion +
    // announced track winners) — see `results.ts`'s own comment on this
    // exact line. Podium/tracks mode pass just `announcedTeamIds`, unchanged.
    const trackWinnerAnnounced =
      selection.mode === "champion"
        ? new Set([...announcedTeamIds, ...selection.announcedTrackWinnerIds])
        : new Set(announcedTeamIds)
    return {
      overall:
        selection.mode === "tracks"
          ? []
          : toPublicRanking(ranking.slice(0, announcedTeamIds.length)),
      trackWinners: buildTrackWinners(ranking, trackWinnerAnnounced),
      ranking: toPublicRanking(ranking),
    }
  }, [judging, submittedTeams, announcedTeamIds, selection.mode, selection.announcedTrackWinnerIds])

  async function publish() {
    setPublishing(true)
    setPublishError(null)
    try {
      const result = await apiSend<PublishResponse>(
        "/api/admin/impact-lab/results/publish",
        "POST",
        {
          cohort,
          announcedTeamIds,
          announcedTrackWinnerIds: selection.announcedTrackWinnerIds,
          announcementMode: selection.mode,
          confirmPodium: selection.confirmPodium,
          confirm: confirmText,
          allowUnscored,
          ...acks,
        }
      )
      setPublishStatus({ published: true, publishedAt: result.publishedAt, recipients: result.recipients })
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : "Could not publish results.")
    } finally {
      setPublishing(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (loadError || !judging) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {loadError ?? "No data"}
      </div>
    )
  }

  if (!judging.finalRunId) {
    return (
      <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
        No final run to publish yet — mark a run final to start judging.
      </p>
    )
  }

  if (publishStatus?.published) {
    return (
      <div className="space-y-4">
        <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">Publish results</h2>
        <div className="flex items-start gap-3 rounded-lg border border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--adm-go)]" />
          <div>
            <p className="text-[13px] font-mono font-semibold text-[var(--adm-go)]">
              Results published
              {publishStatus.publishedAt &&
                ` on ${new Date(publishStatus.publishedAt).toLocaleString()}`}
            </p>
            <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
              {publishStatus.recipients} recipient{publishStatus.recipients === 1 ? "" : "s"}{" "}
              queued for the results email. Announced the wrong winners? Use the correction
              panel below the send section — it never sends a second email.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const unscoredNames = unscoredSubmitted
    .map((t) => t.submission?.projectName ?? t.teamName)
    .join(", ")

  const disabledReason =
    unscoredSubmitted.length > 0 && !allowUnscored
      ? `Every submitted team needs a score first: ${unscoredNames}`
      : !readiness || checking
        ? "Waiting for the pre-publish checks."
        : !readiness.ready
          ? "Fix or acknowledge the pre-publish checks above."
          : confirmText !== "PUBLISH"
            ? 'Type PUBLISH to confirm.'
            : null

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-mono font-semibold text-[var(--adm-text)]">Publish results</h2>
          <p className="mt-1 text-[13px] font-mono text-[var(--adm-text-2)]">
            A one-way door. This closes submissions and judging, freezes the result, and
            queues one email per recipient. It cannot be undone or run twice.
          </p>
        </div>
        {/* Scoring a team happens in the section above, whose own fetch this
            panel does not share — refresh after scoring the last team rather
            than reloading the page. */}
        <button
          type="button"
          onClick={() => void load()}
          className="adm-btn shrink-0"
        >
          Refresh
        </button>
      </div>

      {unscoredSubmitted.length > 0 && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded border p-3 text-[13px] font-mono ${
            allowUnscored
              ? "border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] text-[var(--adm-wait)]"
              : "border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] text-[var(--adm-fail)]"
          }`}
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {allowUnscored
              ? `${unscoredSubmitted.length} submitted team${
                  unscoredSubmitted.length === 1 ? "" : "s"
                } will be published as participants with no rank and no results email: ${unscoredNames}`
              : `Every submitted team needs a score first: ${unscoredNames}`}
          </span>
        </div>
      )}

      {unscoredSubmitted.length > 0 && (
        <label className="flex items-start gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
          <input
            type="checkbox"
            checked={allowUnscored}
            onChange={(e) => setAllowUnscored(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--adm-wait)]"
          />
          <span>
            Publish with unscored teams as participants ({unscoredSubmitted.length}{" "}
            team{unscoredSubmitted.length === 1 ? "" : "s"}). They are left out of the
            ranking and every winner list, and their members see &ldquo;not scored in the
            finals&rdquo; on their own card instead of nothing.
          </span>
        </label>
      )}

      <AnnouncementSelector
        eligibleTeams={eligibleWinners}
        tracks={tracks}
        onChange={handleSelectionChange}
      />

      {preview && (
        <div className="space-y-4 rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)] p-4">
          <p className="text-[13px] font-mono text-[var(--adm-muted)]">
            Preview — exactly what participants will see, by position only
          </p>

          {preview.overall.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-[var(--adm-wait)]" />
              {preview.overall.map((row) => (
                <span
                  key={row.teamId}
                  className="rounded border border-[color-mix(in_srgb,var(--adm-wait)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] px-2 py-1 text-[13px] font-mono text-[var(--adm-wait)]"
                >
                  #{row.rank} {row.projectName}
                </span>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {preview.trackWinners.map((w) => (
              <div key={w.track} className="rounded border border-[var(--adm-line)] bg-[var(--adm-l1)] p-2">
                <p className="truncate text-[13px] font-mono text-[var(--adm-muted)]">
                  {w.track}
                </p>
                <p className="truncate text-[13px] font-mono text-[var(--adm-text)]">{w.projectName}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded border border-[var(--adm-line)]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--adm-line)]">
                  {["Position", "Project", "Track"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[13px] font-mono font-semibold text-[var(--adm-muted)]"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-line)]">
                {preview.ranking.map((row) => (
                  <tr key={row.teamId}>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-muted)]">{row.rank}</td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text)]">
                      {row.projectName}
                    </td>
                    <td className="px-3 py-2 text-[13px] font-mono text-[var(--adm-text-2)]">{row.track}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      )}

      <ReadinessPanel
        readiness={readiness}
        checking={checking}
        error={checkError}
        acks={acks}
        onAck={(ack, value) => setAcks((prev) => ({ ...prev, [ack]: value }))}
      />

      <AnnouncementHeadlines
        cohort={cohort}
        mode={selection.mode}
        announcedTeamIds={announcedTeamIds}
        announcedTrackWinnerIds={selection.announcedTrackWinnerIds}
      />

      <p className="text-sm text-[var(--adm-text-2)]">
        Publishing shows these results to every participant of {cohort} on their dashboard. It sends no email; that is
        the separate send below. Published results cannot be unpublished.
      </p>

      <label className="block max-w-xs">
        <span className="text-[13px] font-mono text-[var(--adm-muted)]">
          Type PUBLISH to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="PUBLISH"
          className="adm-input mt-1"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void publish()}
          disabled={disabledReason !== null || publishing}
          className="adm-btn" data-variant="danger"
        >
          <Send className="h-3.5 w-3.5" />
          {publishing ? "Publishing…" : "Publish results"}
        </button>
        {disabledReason && (
          <span className="text-[13px] font-mono text-[var(--adm-text-2)]">{disabledReason}</span>
        )}
        {publishError && (
          <span role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
            {publishError}
          </span>
        )}
      </div>
    </div>
  )
}

// ─── Correct a published result ────────────────────────────────────────────
