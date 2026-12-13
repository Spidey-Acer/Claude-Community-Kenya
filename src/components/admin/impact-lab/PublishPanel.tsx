"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send,
  Trophy,
} from "lucide-react"
import { apiGet, apiSend } from "./api"
import type {
  AnnouncementSelection,
  EventTrack,
  JudgingData,
  PreviewEmailData,
  PublishTeam,
} from "./results-shared"
import { loadEventTracks, teamOptionLabel } from "./results-shared"
import { buildRanking, buildTrackWinners, toPublicRanking, type ResultsInput } from "@/lib/impact-lab/results/results"
import type { CardPreview, ReadinessAck, ReadinessIssue } from "@/lib/impact-lab/results/publish-readiness"
import { UsSelect } from "@/components/uistacks/UsSelect";

interface PublishStatus {
  published: boolean
  publishedAt: string | null
  recipients: number
}

interface PublishResponse {
  publishedAt: string
  recipients: number
  unranked: number
}

const EMPTY_RESULTS_INPUT_EXTRAS = {
  publishedAt: new Date(0).toISOString(),
  writeupOnly: new Set<string>(),
  range: new Map<string, { low: number; high: number }>(),
}

function looksLikeTrackWinners(
  announcedTeamIds: readonly string[],
  trackByTeamId: ReadonlyMap<string, string>,
  trackCount: number
): boolean {
  if (announcedTeamIds.length === 0 || trackCount === 0) return false
  if (announcedTeamIds.length !== trackCount) return false
  const picked = announcedTeamIds.map((id) => trackByTeamId.get(id))
  if (picked.some((t) => t === undefined)) return false
  return new Set(picked).size === picked.length
}

const PODIUM_LABELS = ["1st place (announced)", "2nd place (announced)", "3rd place (announced)"]

export function TrackPickerGrid({
  tracks,
  eligibleTeams,
  byTrack,
  onSelect,
}: {
  tracks: EventTrack[]
  eligibleTeams: PublishTeam[]
  byTrack: Record<string, string>
  onSelect: (trackLabel: string, teamId: string) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {tracks.map((track) => {
        const options = eligibleTeams.filter((t) => t.track === track.label)
        const selected = byTrack[track.label] ?? ""
        return (
          <label key={track.key} className="block">
            <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
              {track.label} — winner
            </span>
            <UsSelect
              value={selected}
              onChange={(e) => onSelect(track.label, e.target.value)}
              className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            >
              <option value="">— not announced —</option>
              {options.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </UsSelect>
          </label>
        )
      })}
    </div>
  )
}

export function AnnouncementSelector({
  eligibleTeams,
  tracks,
  onChange,
}: {
  eligibleTeams: PublishTeam[]
  tracks: EventTrack[]
  onChange: (selection: AnnouncementSelection) => void
}) {
  const [mode, setMode] = useState<"podium" | "tracks" | "champion">("podium")
  const [modeTouched, setModeTouched] = useState(false)
  const [podium, setPodium] = useState<[string, string, string]>(["", "", ""])
  const [byTrack, setByTrack] = useState<Record<string, string>>({})
  const [champion, setChampion] = useState("")

  const podiumIds = useMemo(() => podium.filter((id) => id !== ""), [podium])
  const trackByTeamId = useMemo(
    () => new Map(eligibleTeams.map((t) => [t.teamId, t.track])),
    [eligibleTeams]
  )

  const podiumLooksLikeTracks = useMemo(
    () => looksLikeTrackWinners(podiumIds, trackByTeamId, tracks.length),
    [podiumIds, trackByTeamId, tracks.length]
  )

  useEffect(() => {
    if (modeTouched) return
    if (!podiumLooksLikeTracks) return
    setMode("tracks")
    const next: Record<string, string> = {}
    for (const id of podiumIds) {
      const track = trackByTeamId.get(id)
      if (track) next[track] = id
    }
    setByTrack(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [podiumLooksLikeTracks, podiumIds.join(","), modeTouched])

  const byTrackIds = useMemo(() => Object.values(byTrack).filter((id) => id !== ""), [byTrack])

  const announcedTeamIds = useMemo(() => {
    if (mode === "tracks") return byTrackIds
    if (mode === "champion") return champion ? [champion] : []
    return podiumIds
  }, [mode, byTrackIds, podiumIds, champion])

  const announcedTrackWinnerIds = mode === "champion" ? byTrackIds : []

  const confirmPodium = mode === "podium" && podiumLooksLikeTracks

  useEffect(() => {
    onChange({ mode, announcedTeamIds, announcedTrackWinnerIds, confirmPodium })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, announcedTeamIds.join(","), announcedTrackWinnerIds.join(","), confirmPodium])

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          What was announced
        </span>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "tracks"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("tracks")
            }}
            className="accent-green-primary"
          />
          One winner per track
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "podium"}
            onChange={() => {
              setModeTouched(true)
              setMode("podium")
            }}
            className="accent-green-primary"
          />
          An overall podium (1st, 2nd, 3rd)
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-body text-text-primary">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "champion"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("champion")
            }}
            className="accent-green-primary"
          />
          A champion, plus a winner per track
        </label>
        {tracks.length === 0 && (
          <span className="text-[10px] font-body text-text-faint">
            (no tracks declared for this event — Events tab)
          </span>
        )}
      </div>

      {mode === "podium" && (
        <div className="grid gap-3 sm:grid-cols-3">
          {PODIUM_LABELS.map((label, i) => (
            <label key={label} className="block">
              <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
                {label}
              </span>
              <UsSelect
                value={podium[i]}
                onChange={(e) => {
                  const next: [string, string, string] = [...podium]
                  next[i] = e.target.value
                  setPodium(next)
                }}
                className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
              >
                <option value="">— not announced —</option>
                {eligibleTeams.map((t) => (
                  <option
                    key={t.teamId}
                    value={t.teamId}
                    disabled={podiumIds.includes(t.teamId) && t.teamId !== podium[i]}
                  >
                    {teamOptionLabel(t)}
                  </option>
                ))}
              </UsSelect>
            </label>
          ))}
        </div>
      )}

      {mode === "tracks" && (
        <TrackPickerGrid
          tracks={tracks}
          eligibleTeams={eligibleTeams}
          byTrack={byTrack}
          onSelect={(trackLabel, teamId) =>
            setByTrack((prev) => ({ ...prev, [trackLabel]: teamId }))
          }
        />
      )}

      {mode === "champion" && (
        <div className="space-y-3">
          <label className="block max-w-xs">
            <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
              Champion (announced)
            </span>
            <UsSelect
              value={champion}
              onChange={(e) => setChampion(e.target.value)}
              className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body text-text-primary focus:border-green-primary focus:outline-none"
            >
              <option value="">— not announced —</option>
              {eligibleTeams.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </UsSelect>
          </label>
          <TrackPickerGrid
            tracks={tracks}
            eligibleTeams={eligibleTeams}
            byTrack={byTrack}
            onSelect={(trackLabel, teamId) =>
              setByTrack((prev) => ({ ...prev, [trackLabel]: teamId }))
            }
          />
        </div>
      )}

      {mode === "podium" && announcedTeamIds.length !== 3 && (
        <p className="text-[11px] font-body text-amber">
          {announcedTeamIds.length} of the usual 3 announced winners selected. Publishing with
          fewer (or none) ranks everyone by score alone — confirm this is intended before
          continuing.
        </p>
      )}

      {mode === "champion" && champion === "" && (
        <p className="text-[11px] font-body text-amber">
          Pick the announced champion before publishing.
        </p>
      )}
      {mode === "champion" &&
        champion !== "" &&
        byTrack[trackByTeamId.get(champion) ?? ""] !== champion && (
          <p className="text-[11px] font-body text-amber">
            The champion&apos;s own track ({trackByTeamId.get(champion) ?? "unknown"}) needs the
            champion picked as its winner above too, or publishing will be refused.
          </p>
        )}

      {confirmPodium && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red/30 bg-red/10 p-3 text-[11px] font-body text-red"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            This selection is one winner per track — the shape that produced Impact Lab 02&apos;s
            wrong podium. You have switched back to &ldquo;overall podium&rdquo; anyway, so the
            server will require an explicit override to accept it. Only continue if the panel
            genuinely announced an overall 1st/2nd/3rd, not one winner per track.
          </span>
        </div>
      )}
    </div>
  )
}

interface AnnouncementHeadlineRow {
  teamId: string
  projectName: string
  headline: string
}

export function AnnouncementHeadlines({
  cohort,
  mode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  mode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  announcedTrackWinnerIds: string[]
}) {
  const [rows, setRows] = useState<AnnouncementHeadlineRow[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ids = useMemo(
    () => [...new Set([...announcedTeamIds, ...(mode === "champion" ? announcedTrackWinnerIds : [])])],
    [mode, announcedTeamIds, announcedTrackWinnerIds]
  )

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (ids.length === 0) {
        setRows(null)
        setError(null)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const announcedParam = encodeURIComponent(announcedTeamIds.join(","))
        const trackWinnersParam = encodeURIComponent(announcedTrackWinnerIds.join(","))
        const results = await Promise.all(
          ids.map((teamId) =>
            apiGet<PreviewEmailData>(
              `/api/admin/impact-lab/results/preview-email?cohort=${cohort}` +
                `&teamId=${encodeURIComponent(teamId)}&announced=${announcedParam}` +
                `&announcementMode=${mode}` +
                (mode === "champion" ? `&announcedTrackWinnerIds=${trackWinnersParam}` : "")
            )
          )
        )
        if (cancelled) return
        setRows(
          results.map((r, i) => ({
            teamId: ids[i],
            projectName: r.projectName,
            headline: r.headline,
          }))
        )
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not read back what each team would be told.")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cohort, mode, ids.join(",")])

  if (ids.length === 0) return null

  return (
    <div className="space-y-1.5 rounded border border-cyan/30 bg-cyan/10 p-3">
      <p className="text-[10px] font-body uppercase tracking-wider text-cyan">
        What each team will be told
      </p>
      {loading && (
        <p className="text-[11px] font-body text-text-dim">Reading back each team&apos;s email…</p>
      )}
      {error && (
        <p role="alert" className="text-[11px] font-body text-red">
          {error}
        </p>
      )}
      {rows?.map((row) => (
        <p key={row.teamId} className="text-[11px] font-body text-text-primary">
          <span className="font-semibold">{row.projectName}</span> will be told: {row.headline}
        </p>
      ))}
    </div>
  )
}

interface ReadinessView {
  ready: boolean
  issues: ReadinessIssue[]
  cards: CardPreview[]
  recipients: number
}

const ACK_LABELS: Record<ReadinessAck, string> = {
  confirmNoWinners: "No winners were announced. Publish without any.",
  acknowledgeUnderJudged: "Publish these teams ranked on fewer judges.",
  acknowledgeTies: "Keep this tie order (set by team id).",
}

function ReadinessPanel({
  readiness,
  checking,
  error,
  acks,
  onAck,
}: {
  readiness: ReadinessView | null
  checking: boolean
  error: string | null
  acks: Record<ReadinessAck, boolean>
  onAck: (ack: ReadinessAck, value: boolean) => void
}) {
  if (error) {
    return (
      <div role="alert" className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        Could not run the pre-publish checks: {error}
      </div>
    )
  }
  if (!readiness) {
    return (
      <p className="text-[11px] font-body text-text-faint">
        {checking ? "Running pre-publish checks…" : "Pre-publish checks have not run yet."}
      </p>
    )
  }

  const blocks = readiness.issues.filter((i) => i.level === "block")
  const warns = readiness.issues.filter((i) => i.level === "warn")

  return (
    <div className="space-y-3 rounded-lg border border-border-default bg-bg-secondary p-4">
      <div className="flex items-center gap-2">
        {readiness.ready ? (
          <CheckCircle2 className="h-4 w-4 text-green-primary" />
        ) : (
          <AlertTriangle className="h-4 w-4 text-red" />
        )}
        <p className="text-[11px] font-body font-semibold text-text-primary">
          {readiness.ready
            ? "Pre-publish checks pass"
            : `${blocks.filter((b) => !b.acknowledged).length} check${
                blocks.filter((b) => !b.acknowledged).length === 1 ? "" : "s"
              } block publishing`}
          {checking && <span className="ml-2 font-normal text-text-faint">rechecking…</span>}
        </p>
      </div>

      {[...blocks, ...warns].map((issue, i) => (
        <div
          key={`${issue.code}-${i}`}
          className={`rounded border p-2 text-[11px] font-body ${
            issue.level === "warn" || issue.acknowledged
              ? "border-amber/30 bg-amber/10 text-amber"
              : "border-red/30 bg-red/10 text-red"
          }`}
        >
          <p>{issue.message}</p>
          {issue.ack && (
            <label className="mt-2 flex items-start gap-2 text-text-dim">
              <input
                type="checkbox"
                checked={acks[issue.ack]}
                onChange={(e) => onAck(issue.ack as ReadinessAck, e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber"
              />
              <span>{ACK_LABELS[issue.ack]}</span>
            </label>
          )}
        </div>
      ))}

      <p className="text-[11px] font-body text-text-dim">
        <span className="font-semibold text-green-primary">{readiness.recipients}</span> recipient
        {readiness.recipients === 1 ? "" : "s"} will be queued for the results email (counted by
        the server, the same way publishing queues them).
      </p>

      {readiness.cards.length > 0 && (
        <details>
          <summary className="cursor-pointer text-[10px] font-body uppercase tracking-wider text-text-faint">
            What each card and certificate will print ({readiness.cards.length})
          </summary>
          <div className="mt-2 overflow-x-auto rounded border border-border-default">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Team", "Project", "Track", "Title", "Judges", "Headline"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {readiness.cards.map((c) => (
                  <tr key={c.teamId}>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">
                      {c.teamName} <span className="text-text-faint">({c.teamId})</span>
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">{c.projectName}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{c.track}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">
                      {c.title}
                      {c.overallRank !== null ? ` · #${c.overallRank}` : ""}
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{c.judgeCount ?? "-"}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">{c.headlines.join(" / ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}

export function PublishPanel({
  cohort,
  onAnnouncementChange,
}: {
  cohort: string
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
  const [allowUnscored, setAllowUnscored] = useState(false)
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
  const eligibleWinners = useMemo(
    () => submittedTeams.filter((t) => scoredTeamIds.has(t.teamId)),
    [submittedTeams, scoredTeamIds]
  )
  const announcedTeamIds = selection.announcedTeamIds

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
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (loadError || !judging) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {loadError ?? "No data"}
      </div>
    )
  }

  if (!judging.finalRunId) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        No final run to publish yet — mark a run final to start judging.
      </p>
    )
  }

  if (publishStatus?.published) {
    return (
      <div className="space-y-4">
        <h2 className="text-sm font-body font-semibold text-text-primary">Publish results</h2>
        <div className="flex items-start gap-3 rounded-lg border border-green-primary/30 bg-green-primary/10 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-primary" />
          <div>
            <p className="text-[12px] font-body font-semibold text-green-primary">
              Results published
              {publishStatus.publishedAt &&
                ` on ${new Date(publishStatus.publishedAt).toLocaleString()}`}
            </p>
            <p className="mt-1 text-[11px] font-body text-text-dim">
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
          <h2 className="text-sm font-body font-semibold text-text-primary">Publish results</h2>
          <p className="mt-1 text-[11px] font-body text-text-dim">
            A one-way door. This closes submissions and judging, freezes the result, and
            queues one email per recipient. It cannot be undone or run twice.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="shrink-0 rounded border border-border-default bg-bg-elevated px-3 py-1.5 text-[10px] font-body uppercase tracking-wider text-text-dim hover:bg-bg-elevated"
        >
          Refresh
        </button>
      </div>

      {unscoredSubmitted.length > 0 && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded border p-3 text-[11px] font-body ${
            allowUnscored
              ? "border-amber/30 bg-amber/10 text-amber"
              : "border-red/30 bg-red/10 text-red"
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
        <label className="flex items-start gap-2 text-[11px] font-body text-text-dim">
          <input
            type="checkbox"
            checked={allowUnscored}
            onChange={(e) => setAllowUnscored(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber"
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
        <div className="space-y-4 rounded-lg border border-border-default bg-bg-secondary p-4">
          <p className="text-[10px] font-body uppercase tracking-wider text-text-faint">
            Preview — exactly what participants will see, by position only
          </p>

          {preview.overall.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber" />
              {preview.overall.map((row) => (
                <span
                  key={row.teamId}
                  className="rounded border border-amber/30 bg-amber/10 px-2 py-1 text-[11px] font-body text-amber"
                >
                  #{row.rank} {row.projectName}
                </span>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {preview.trackWinners.map((w) => (
              <div key={w.track} className="rounded border border-border-default bg-bg-card p-2">
                <p className="truncate text-[9px] font-body uppercase tracking-wider text-text-faint">
                  {w.track}
                </p>
                <p className="truncate text-[11px] font-body text-text-primary">{w.projectName}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded border border-border-default">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border-default">
                  {["Position", "Project", "Track"].map((h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-3 py-2 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-default">
                {preview.ranking.map((row) => (
                  <tr key={row.teamId}>
                    <td className="px-3 py-2 text-[11px] font-body text-text-faint">{row.rank}</td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-primary">
                      {row.projectName}
                    </td>
                    <td className="px-3 py-2 text-[11px] font-body text-text-dim">{row.track}</td>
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

      <label className="block max-w-xs">
        <span className="text-[10px] font-body uppercase tracking-wider text-text-faint">
          Type PUBLISH to confirm
        </span>
        <input
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="PUBLISH"
          className="mt-1 w-full rounded border border-border-default bg-bg-card px-2 py-1.5 text-[11px] font-body uppercase text-text-primary focus:border-red focus:outline-none"
        />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void publish()}
          disabled={disabledReason !== null || publishing}
          className="flex items-center gap-2 rounded border border-red/40 bg-red/10 px-4 py-2 text-[11px] font-body uppercase tracking-wider text-red transition-colors hover:bg-red/20 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {publishing ? "Publishing…" : "Publish results"}
        </button>
        {disabledReason && (
          <span className="text-[11px] font-body text-text-dim">{disabledReason}</span>
        )}
        {publishError && (
          <span role="alert" className="text-[11px] font-body text-red">
            {publishError}
          </span>
        )}
      </div>
    </div>
  )
}
