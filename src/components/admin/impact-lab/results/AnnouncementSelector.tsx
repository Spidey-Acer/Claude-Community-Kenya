"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { PublishTeam, EventTrack, teamOptionLabel, AnnouncementSelection, looksLikeTrackWinners, PODIUM_LABELS } from "./shared"

/**
 * The team-picking widget shared by `PublishPanel` and `CorrectionPanel` — one
 * announcement-mode toggle plus the matching selection UI, so a publish and a
 * later correction can never disagree about what "tracks mode" even looks
 * like on screen.
 *
 * Owns its own selection state and reports only the derived
 * `{ mode, announcedTeamIds }` upward via `onChange` — the caller never feeds
 * a value back down, so there is no controlled-component loop to get wrong.
 *
 * Preselects "tracks" mode the moment the ticked podium slots are exactly one
 * team per track, in distinct tracks — the exact shape that silently produced
 * Impact Lab 02's wrong overall 1-2-3 (see the module doc comment on
 * `results.ts`). Never fires again once the operator has touched the mode
 * toggle themselves, so an explicit "podium" choice always sticks.
 */
/**
 * The "one winner per track" select grid — identical widget for "tracks"
 * mode (where it IS the whole announcement) and "champion" mode (where it
 * names the track winners announced alongside the champion). Both modes key
 * their selection by track label in the same `byTrack` state shape, so this
 * is one render function rather than two copies that could drift.
 */
function TrackPickerGrid({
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
              {track.label} — winner
            </span>
            <select
              value={selected}
              onChange={(e) => onSelect(track.label, e.target.value)}
              className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
            >
              <option value="">— not announced —</option>
              {options.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </select>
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
  // Shared by "tracks" mode (the whole announcement) and "champion" mode (the
  // track winners announced alongside the champion) — see `TrackPickerGrid`.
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

  // Only meaningful in "champion" mode — the track winners announced
  // alongside the champion. `[]` in every other mode (`buildSnapshot` ignores
  // it outside "champion" mode anyway, but sending it only where it applies
  // keeps the wire payload honest about what this mode actually means).
  const announcedTrackWinnerIds = mode === "champion" ? byTrackIds : []

  // True exactly when the operator has explicitly overridden the auto-detect
  // above back to "podium" despite the ticked teams matching the per-track
  // fingerprint — see `AnnouncementSelection.confirmPodium`'s own doc
  // comment for why this is safe to derive rather than a separate checkbox.
  // Scoped to "podium" mode only: the podium-lookalike guard the server
  // enforces never fires for "champion" mode (see `publish/route.ts`'s own
  // `mode === "podium"` scoping), so there is nothing here to override.
  const confirmPodium = mode === "podium" && podiumLooksLikeTracks

  useEffect(() => {
    onChange({ mode, announcedTeamIds, announcedTrackWinnerIds, confirmPodium })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, announcedTeamIds.join(","), announcedTrackWinnerIds.join(","), confirmPodium])

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
          What was announced
        </span>
        <label className="flex items-center gap-1.5 text-[11px] font-mono text-[#e0e0e0]">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "tracks"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("tracks")
            }}
            className="accent-[#00ff41]"
          />
          One winner per track
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-mono text-[#e0e0e0]">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "podium"}
            onChange={() => {
              setModeTouched(true)
              setMode("podium")
            }}
            className="accent-[#00ff41]"
          />
          An overall podium (1st, 2nd, 3rd)
        </label>
        <label className="flex items-center gap-1.5 text-[11px] font-mono text-[#e0e0e0]">
          <input
            type="radio"
            name="announcement-mode"
            checked={mode === "champion"}
            disabled={tracks.length === 0}
            onChange={() => {
              setModeTouched(true)
              setMode("champion")
            }}
            className="accent-[#00ff41]"
          />
          A champion, plus a winner per track
        </label>
        {tracks.length === 0 && (
          <span className="text-[10px] font-mono text-[#555]">
            (no tracks declared for this event — Events tab)
          </span>
        )}
      </div>

      {mode === "podium" && (
        <div className="grid gap-3 sm:grid-cols-3">
          {PODIUM_LABELS.map((label, i) => (
            <label key={label} className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
                {label}
              </span>
              <select
                value={podium[i]}
                onChange={(e) => {
                  const next: [string, string, string] = [...podium]
                  next[i] = e.target.value
                  setPodium(next)
                }}
                className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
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
              </select>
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
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#555]">
              Champion (announced)
            </span>
            <select
              value={champion}
              onChange={(e) => setChampion(e.target.value)}
              className="mt-1 w-full rounded border border-[#1e1e1e] bg-[#111] px-2 py-1.5 text-[11px] font-mono text-[#e0e0e0] focus:border-[#00ff41] focus:outline-none"
            >
              <option value="">— not announced —</option>
              {eligibleTeams.map((t) => (
                <option key={t.teamId} value={t.teamId}>
                  {teamOptionLabel(t)}
                </option>
              ))}
            </select>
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
        <p className="text-[11px] font-mono text-[#ffb000]">
          {announcedTeamIds.length} of the usual 3 announced winners selected. Publishing with
          fewer (or none) ranks everyone by score alone — confirm this is intended before
          continuing.
        </p>
      )}

      {mode === "champion" && champion === "" && (
        <p className="text-[11px] font-mono text-[#ffb000]">
          Pick the announced champion before publishing.
        </p>
      )}
      {mode === "champion" &&
        champion !== "" &&
        byTrack[trackByTeamId.get(champion) ?? ""] !== champion && (
          <p className="text-[11px] font-mono text-[#ffb000]">
            The champion&apos;s own track ({trackByTeamId.get(champion) ?? "unknown"}) needs the
            champion picked as its winner above too, or publishing will be refused.
          </p>
        )}

      {confirmPodium && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-[#ff3333]/30 bg-[#ff3333]/10 p-3 text-[11px] font-mono text-[#ff3333]"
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
