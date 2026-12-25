"use client"

/**
 * Admin panel: preview and apply placement of people who are on no team.
 * Wraps POST /api/admin/impact-lab/rematch (mode "place-unassigned"). The first
 * call is always a dry run; "Apply" repeats it with write: true. Terminal Noir.
 */

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { apiSend, ApiError } from "./api"

const MAX_TEAM_SIZE = 5
const REMATCH_URL = "/api/admin/impact-lab/rematch"

interface PlacementMove {
  participantId: string
  fullName: string
  toTeamId: string
  teamName: string
}

interface PlacementPreview {
  moves: PlacementMove[]
  newTeams: { id: string; name: string; size: number }[]
  stillUnassigned: number
  skipped: { notCheckedIn: number; placedBefore: number }
  warnings: string[]
}

interface PlaceUnassignedPanelProps {
  cohort: string
  onApplied: () => void
}

/** Count moves per team name, in first-seen order. */
function countByTeam(moves: PlacementMove[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const move of moves) counts.set(move.teamName, (counts.get(move.teamName) ?? 0) + 1)
  return [...counts.entries()]
}

export function PlaceUnassignedPanel({ cohort, onApplied }: PlaceUnassignedPanelProps) {
  const [preview, setPreview] = useState<PlacementPreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [onlyCheckedIn, setOnlyCheckedIn] = useState(true)

  const request = (write: boolean) =>
    apiSend<PlacementPreview>(REMATCH_URL, "POST", {
      cohort,
      mode: "place-unassigned",
      maxTeamSize: MAX_TEAM_SIZE,
      onlyCheckedIn,
      ...(write ? { write: true } : {}),
    })

  async function runPreview() {
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      setPreview(await request(false))
    } catch (e) {
      setPreview(null)
      setError(e instanceof Error ? e.message : "Preview failed")
    } finally {
      setBusy(false)
    }
  }

  async function apply() {
    if (!preview) return
    setBusy(true)
    setError(null)
    setSuccess(null)
    try {
      // The write recomputes from the rosters at write time, so report its
      // own count rather than the preview's.
      const applied = await request(true)
      setPreview(null)
      setSuccess(
        `Placed ${applied.moves.length} people` +
          (applied.newTeams.length ? `, ${applied.newTeams.length} new team(s)` : "") +
          `. ${applied.stillUnassigned} still without a team.`
      )
      onApplied()
    } catch (e) {
      setPreview(null)
      if (e instanceof ApiError && e.code === "STALE_ROSTERS") {
        setError("Teams changed since the preview. Preview again.")
      } else {
        setError(e instanceof Error ? e.message : "Placement failed")
      }
    } finally {
      setBusy(false)
    }
  }

  const newTeamIds = new Set(preview?.newTeams.map((t) => t.id))
  const placedCount = preview?.moves.length ?? 0
  const intoExisting = preview ? preview.moves.filter((m) => !newTeamIds.has(m.toTeamId)).length : 0
  const buttonClass =
    "px-3 py-1.5 rounded border border-[color-mix(in_srgb,var(--adm-go)_30%,transparent)] text-[13px] font-mono text-[var(--adm-go)] hover:bg-[color-mix(in_srgb,var(--adm-go)_10%,transparent)] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"

  return (
    <div className="bg-[var(--adm-l1)] border border-[var(--adm-line)] rounded-lg p-4 space-y-3">
      <div>
        <h3 className="text-sm font-mono font-semibold text-[var(--adm-go)]">Place people without a team</h3>
        <p className="mt-1 text-[13px] font-mono text-[var(--adm-muted)]">
          Fills free seats first, then makes new teams of 3-5 by track. Nobody already on a team moves. Max 5. People placed once are never placed again.
        </p>
      </div>

      <label className="flex items-center gap-2 text-[13px] font-mono text-[var(--adm-text-2)]">
        <input
          type="checkbox"
          checked={onlyCheckedIn}
          disabled={busy}
          onChange={(e) => {
            setOnlyCheckedIn(e.target.checked)
            setPreview(null)
          }}
        />
        Only people checked in on the site
      </label>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void runPreview()} disabled={busy} className={buttonClass}>
          {busy && <Loader2 className="w-3 h-3 animate-spin" />}
          Preview placement
        </button>
        {preview && placedCount > 0 && (
          <button type="button" onClick={() => void apply()} disabled={busy} className={buttonClass}>
            Apply placement ({placedCount} people)
          </button>
        )}
      </div>

      <div aria-live="polite" className="space-y-2">
        {error && (
          <div className="p-2 bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] rounded text-[13px] font-mono text-[var(--adm-fail)]">
            {error}
          </div>
        )}
        {success && <div className="text-[13px] font-mono text-[var(--adm-go)]">{success}</div>}
        {preview && (
          <div className="text-[13px] font-mono text-[var(--adm-text-2)] space-y-2">
            <ul className="space-y-0.5">
              <li><strong className="text-[var(--adm-go)]">{placedCount}</strong> to place</li>
              <li><strong className="text-[var(--adm-go)]">{intoExisting}</strong> into existing teams</li>
              <li><strong className="text-[var(--adm-go)]">{preview.newTeams.length}</strong> new teams</li>
              <li><strong className="text-[var(--adm-go)]">{preview.stillUnassigned}</strong> still without a team</li>
              {preview.skipped.notCheckedIn > 0 && (
                <li><strong className="text-[var(--adm-wait)]">{preview.skipped.notCheckedIn}</strong> skipped: not checked in</li>
              )}
              {preview.skipped.placedBefore > 0 && (
                <li>
                  <strong className="text-[var(--adm-wait)]">{preview.skipped.placedBefore}</strong> skipped: placed before, then came off a team (seat by hand)
                </li>
              )}
            </ul>
            {preview.newTeams.length > 0 && (
              <ul className="text-[var(--adm-muted)]">
                {preview.newTeams.map((t) => (
                  <li key={t.id}>New: {t.name} ({t.size})</li>
                ))}
              </ul>
            )}
            {preview.moves.length > 0 && (
              <ul className="text-[var(--adm-muted)]">
                {countByTeam(preview.moves).map(([teamName, count]) => (
                  <li key={teamName}>{teamName} +{count}</li>
                ))}
              </ul>
            )}
            {preview.warnings.length > 0 && (
              <ul className="list-disc pl-4 text-[13px] text-[var(--adm-wait)]">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
