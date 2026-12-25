"use client"

import { useEffect, useMemo, useState } from "react"
import { apiGet } from "../api"
import { PreviewEmailData } from "./PreviewEmailPanel"

/** One announced team's read-back, from `preview-email`'s own `headline` field. */
interface AnnouncementHeadlineRow {
  teamId: string
  projectName: string
  headline: string
}

/**
 * The sentence an operator reads before confirming — "ElimuTayari will be
 * told: Runner-up — 3rd overall." One row per announced team (podium mode),
 * per declared track winner (tracks mode — every id in `announcedTeamIds`
 * already IS that track's winner in this mode; see `AnnouncementSelector`),
 * or per champion-plus-track-winner (champion mode — the union of
 * `announcedTeamIds` (the champion) and `announcedTrackWinnerIds`, so the
 * champion's own headline and every other announced track winner's each get
 * their own row).
 *
 * This is the actual fix for Impact Lab 02 (3 September 2026): the operator
 * ticked three teams and never saw the consequence before publishing: the
 * wrong podium was only caught two days later by reading the PDF. Each
 * sentence here is read off `preview-email`'s own `headline` — the same
 * `Placement` the real email renders from — so what an organiser reads here
 * cannot disagree with what a team actually receives. Calls
 * `preview-email`'s GET only: no write, no enqueue, nothing to undo if the
 * organiser changes their mind before pressing confirm.
 */
export function AnnouncementHeadlines({
  cohort,
  mode,
  announcedTeamIds,
  announcedTrackWinnerIds,
}: {
  cohort: string
  mode: "podium" | "tracks" | "champion"
  announcedTeamIds: string[]
  /** Only meaningful in "champion" mode — `[]` in every other mode. */
  announcedTrackWinnerIds: string[]
}) {
  const [rows, setRows] = useState<AnnouncementHeadlineRow[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Champion mode needs a readback for the champion AND every other
  // announced track winner — `announcedTeamIds` alone (just the champion)
  // would silently skip every track winner's own headline.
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
    // `ids.join(",")` is the real dependency — re-fires exactly when the
    // selection's contents change, not on every render a new array identity
    // would otherwise trigger. Same pattern as `PreviewEmailPanel`'s own
    // effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cohort, mode, ids.join(",")])

  if (ids.length === 0) return null

  return (
    <div className="space-y-1.5 rounded border border-[color-mix(in_srgb,var(--adm-info)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-info)_10%,transparent)] p-3">
      <p className="text-[13px] font-mono text-[var(--adm-info)]">
        What each team will be told
      </p>
      {loading && (
        <p className="text-[13px] font-mono text-[var(--adm-text-2)]">Reading back each team&apos;s email…</p>
      )}
      {error && (
        <p role="alert" className="text-[13px] font-mono text-[var(--adm-fail)]">
          {error}
        </p>
      )}
      {rows?.map((row) => (
        <p key={row.teamId} className="text-[13px] font-mono text-[var(--adm-text)]">
          <span className="font-semibold">{row.projectName}</span> will be told: {row.headline}
        </p>
      ))}
    </div>
  )
}
