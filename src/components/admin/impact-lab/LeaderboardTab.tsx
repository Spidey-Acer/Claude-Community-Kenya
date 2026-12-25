"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Download, Trophy } from "lucide-react"
import { DataTable } from "@/components/admin/ui/DataTable"
import { EmptyState } from "@/components/admin/ui/EmptyState"
import { FilterBar } from "@/components/admin/ui/FilterBar"
import { Panel } from "@/components/admin/ui/Panel"
import { apiGet } from "./api"
import { Loading, Notice } from "./Notice"
import { ShowMore, useSteps } from "./ShowMore"
import {
  trackWinners,
  type JudgingCriterion,
  type JudgingRubric,
  type TeamStanding,
} from "@/lib/impact-lab/judging"

interface LeaderboardTeam {
  teamId: string
  teamName: string
  /** Resolved by the judging route from the team's `trackKey`, not parsed here. */
  track: string
  memberCount: number
  submission: { projectName: string } | null
}

interface JudgingData {
  finalRunId: string | null
  teams: LeaderboardTeam[]
  standings: TeamStanding[]
  /**
   * Optional only for the transition while the API route is being made
   * cohort-aware. Falls back to Impact Lab, which is what every stored score
   * predating this field was made with.
   */
  rubric?: JudgingRubric
}

/**
 * Organiser-facing leaderboard. Reuses the same `standings` the judge screen
 * writes to — this is not a second aggregation, just a second view of it.
 * `standings()` only returns teams that have at least one score, so a team
 * nobody has touched never appears there; those are the ones most likely to
 * be missed at 5am, so they get their own flagged section here instead of
 * silently sorting to the bottom.
 */
export function LeaderboardTab({ cohort }: { cohort: string }) {
  const [data, setData] = useState<JudgingData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await apiGet<JudgingData>(`/api/admin/impact-lab/judging?cohort=${cohort}`))
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load standings")
    } finally {
      setLoading(false)
    }
  }, [cohort])

  useEffect(() => {
    void load()
  }, [load])

  // Rank is taken before the search narrows the list, so it stays the true rank.
  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    const byId = new Map((data?.teams ?? []).map((t) => [t.teamId, t]))
    return (data?.standings ?? [])
      .map((standing, i) => ({ standing, rank: i + 1, team: byId.get(standing.teamId) }))
      .filter((r) => !q || `${r.team?.teamName} ${r.team?.submission?.projectName} ${r.team?.track}`.toLowerCase().includes(q))
  }, [data, search])
  const steps = useSteps(found, search)

  if (loading) return <Loading label="Loading standings" />

  if (error || !data) {
    return <EmptyState kind="failed" message={error ?? "No data"} onRetry={() => void load()} />
  }

  if (!data.finalRunId) {
    return <EmptyState message="No final run yet. Mark a run final to start judging." />
  }

  // No fallback rubric: this table is what winners get announced off. Guessing
  // the rubric would label columns and quote totals against criteria the judges
  // never scored, and it would look right.
  const rubric = data.rubric
  if (!rubric) {
    return (
      <EmptyState
        kind="failed"
        message="The judging rubric for this event did not load, so the leaderboard is hidden rather than shown against the wrong criteria. Reload before announcing anything."
        onRetry={() => void load()}
      />
    )
  }

  const teamNameById = new Map(data.teams.map((t) => [t.teamId, t.teamName]))
  // Tracks come from the server, resolved from how the matcher partitioned
  // each team. Letting trackWinners parse the team name instead collapsed
  // every matcher-built team into one "Unassigned" track with one winner.
  const trackById = new Map(data.teams.map((t) => [t.teamId, t.track]))
  const scoredIds = new Set(data.standings.map((s) => s.teamId))
  const unscored = data.teams.filter((t) => !scoredIds.has(t.teamId))
  const { winners, champion } = trackWinners(data.standings, teamNameById, trackById)

  return (
    <div className="space-y-4">
      <div className="lab-actions justify-between">
        <p className="lab-meta">
          <span><b>{data.standings.length}</b> of {data.teams.length} teams have at least one score</span>
        </p>
        <span className="lab-actions">
          <button type="button" className="adm-btn" onClick={() => void load()}>Refresh</button>
          <a href={`/api/admin/impact-lab/judging/export?cohort=${cohort}`} className="adm-btn">
            <Download className="h-4 w-4" aria-hidden /> Download CSV
          </a>
        </span>
      </div>

      {/* The program promises a per-track winner AND an overall champion — the
          ranked table below answers "who scored highest overall", not "who won
          Kilimo", so both need their own surface rather than making someone
          eyeball it off the full list at 5am. */}
      {champion && (
        <Panel title="Overall champion">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 shrink-0 text-[var(--adm-wait)]" aria-hidden />
            <div className="min-w-0">
              <p className="font-mono text-base font-bold text-[var(--adm-text)]">{champion.teamName}</p>
              <p className="text-sm text-[var(--adm-text-2)]">
                {champion.track} · {champion.average} of {rubric.totalOutOf} · {champion.judgeCount} judge
                {champion.judgeCount === 1 ? "" : "s"}
              </p>
            </div>
          </div>
        </Panel>
      )}

      {winners.length > 0 && (
        <Panel title="Track winners">
          <ul>
            {winners.map((w) => (
              <li key={w.track} className="lab-person">
                <div>
                  <strong>{w.teamName}</strong>
                  <small>{w.track}</small>
                </div>
                <span className="lab-meta"><b>{w.average}</b> of {rubric.totalOutOf}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {unscored.length > 0 && (
        <Notice tone="fail">
          Not yet scored by any judge:{" "}
          {/* Team names were not unique at the Health Lab, so the name alone
              pointed at the wrong team: say which project, or that there is none. */}
          {unscored
            .map((t) => (t.submission ? `${t.submission.projectName} (${t.teamName})` : `${t.teamName} (no submission)`))
            .join(", ")}
        </Notice>
      )}

      {data.standings.length > 0 && (
        <FilterBar search={search} onSearch={setSearch} placeholder="Team, project or track" onClear={() => setSearch("")} />
      )}

      <Panel title="Ranking" flush>
        <div className="lab-scroll">
          <DataTable
            label="Ranking"
            emptyMessage="No scores recorded yet."
            filtered={Boolean(search)}
            columns={[
              { header: "Team" },
              { header: "Average", numeric: true },
              { header: "Judges", numeric: true },
              ...rubric.criteria.map((c: JudgingCriterion) => ({ header: `${c.label} (judges)`, numeric: true })),
            ]}
            rows={steps.visible.map(({ standing: s, rank, team }) => ({
              id: s.teamId,
              cells: [
                <span key="t">
                  <strong className="block text-[var(--adm-text)]">{rank}. {team?.teamName ?? s.teamId}</strong>
                  {team?.submission?.projectName ?? "No project"}
                </span>,
                <strong key="a" data-tone="go">
                  <span className="lab-cell-label">Average </span>
                  {s.average}
                </strong>,
                <span key="j">
                  <span className="lab-cell-label">Judges </span>
                  {s.judgeCount}
                </span>,
                /* Mean, then how many judges reached that criterion. The count
                   separates "the panel agreed this was weak" from "one judge of
                   four got that far"; a criterion nobody scored shows a dash,
                   not a zero that reads as an earned mark. */
                ...rubric.criteria.map((c: JudgingCriterion) => {
                  const judges = s.criterionJudgeCounts?.[c.key] ?? 0
                  return (
                    <span key={c.key}>
                      <span className="lab-cell-label">{c.label} </span>
                      {judges === 0 ? "-" : `${s.criterionAverages[c.key] ?? 0} (${judges})`}
                    </span>
                  )
                }),
              ],
            }))}
          />
        </div>
      </Panel>
      <ShowMore {...steps} />
    </div>
  )
}
