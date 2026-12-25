"use client"

import { useEffect, useMemo, useState } from "react"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet } from "./api"
import { Loading, Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"
import { findTeamMatches, type TeamLookupMatch } from "@/lib/impact-lab/team-lookup"
import type { MatchResult, ParticipantRow, RunSummary } from "./types"

interface TeamLookupProps {
  cohort: string
}

/** The subset of GET /runs/[id]'s response this lookup needs. */
interface RunDetailData {
  id: string
  result: MatchResult
}

/** How long to wait after the last keystroke before re-filtering. */
const SEARCH_DEBOUNCE_MS = 150

/**
 * Check-in desk "which team am I in?" lookup. Loads the cohort's final run
 * (falling back to the newest draft) plus the participant directory once,
 * then filters client-side as the desk crew types — no per-keystroke API call.
 */
export function TeamLookup({ cohort }: TeamLookupProps) {
  const [teams, setTeams] = useState<MatchResult["teams"]>([])
  const [participants, setParticipants] = useState<ParticipantRow[]>([])
  const [sourceNote, setSourceNote] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [rawSearch, setRawSearch] = useState("")
  const [search, setSearch] = useState("")

  useEffect(() => {
    const handle = setTimeout(() => setSearch(rawSearch), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(handle)
  }, [rawSearch])

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const [runs, participantRows] = await Promise.all([
          apiGet<RunSummary[]>(`/api/admin/impact-lab/runs?cohort=${cohort}`),
          apiGet<ParticipantRow[]>(`/api/admin/impact-lab/participants?cohort=${cohort}`),
        ])
        if (cancelled) return
        setParticipants(participantRows)

        if (runs.length === 0) {
          setTeams([])
          setSourceNote(null)
          return
        }
        // Runs are returned newest-first, so runs[0] is the newest draft fallback.
        const finalRun = runs.find((r) => r.isFinal)
        const chosen = finalRun ?? runs[0]
        const detail = await apiGet<RunDetailData>(`/api/admin/impact-lab/runs/${chosen.id}`)
        if (cancelled) return
        setTeams(detail.result.teams)
        setSourceNote(finalRun ? null : "No final run yet — showing the latest draft.")
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load teams")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [cohort])

  const matches: TeamLookupMatch[] = useMemo(
    () => findTeamMatches(teams, participants, search),
    [teams, participants, search]
  )
  const steps = useSteps(matches, search)

  return (
    <Panel title="Find a person's team">
      <div className="space-y-2">
        <input
          type="search"
          aria-label="Find a person's team by name or email"
          value={rawSearch}
          onChange={(e) => setRawSearch(e.target.value)}
          placeholder="Name or email"
          className="adm-input"
        />
        {loading && <Loading label="Loading teams" />}
        {error && <Notice tone="fail">{error}</Notice>}
        {!loading && !error && sourceNote && <Notice tone="wait">{sourceNote}</Notice>}
        {!loading && !error && search.trim() && matches.length === 0 && (
          <EmptyState kind="nomatch" message={`No one matches "${search}".`} />
        )}
        {!loading && !error && search.trim() && matches.length > 0 && (
          <ul>
            {steps.visible.map((m) => (
              <li key={m.participantId} className="lab-person">
                <div>
                  <strong>{m.fullName}</strong>
                  <small>{m.email}</small>
                  {m.onTeam && m.teammates.length > 0 && <small>With: {m.teammates.join(", ")}</small>}
                </div>
                {m.onTeam ? (
                  <span className="lab-meta">
                    <span data-tone="go">{m.table != null ? `Table ${m.table} · ${m.teamName}` : m.teamName}</span>
                    {m.trackKey && <span data-tone="info">{m.trackKey}</span>}
                  </span>
                ) : (
                  <span data-tone="wait" className="text-[13px]">Not on a team yet, place at the desk</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {!loading && !error && search.trim() && <ShowMore {...steps} />}
      </div>
    </Panel>
  )
}
