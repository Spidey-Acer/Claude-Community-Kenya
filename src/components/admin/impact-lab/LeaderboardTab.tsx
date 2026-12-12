"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Download, Loader2, Trophy } from "lucide-react"
import { apiGet } from "./api"
import {
  trackWinners,
  type JudgingCriterion,
  type JudgingRubric,
  type TeamStanding,
} from "@/lib/impact-lab/judging/judging"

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

  if (loading) {
    return (
      <div className="p-8 text-center">
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-text-faint" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded border border-red/30 bg-red/10 p-2 text-[11px] font-body text-red">
        {error ?? "No data"}
      </div>
    )
  }

  if (!data.finalRunId) {
    return (
      <p className="p-8 text-center text-sm font-body text-text-faint">
        No final run published yet — mark a run final to start judging.
      </p>
    )
  }

  // No fallback rubric: this table is what winners get announced off. Guessing
  // the rubric would label columns and quote totals against criteria the judges
  // never scored, and it would look right.
  const rubric = data.rubric
  if (!rubric) {
    return (
      <p className="p-8 text-center text-sm font-body text-red" role="alert">
        The judging rubric for this cohort did not load — the leaderboard is
        hidden rather than shown against the wrong criteria. Reload before
        announcing anything.
      </p>
    )
  }

  const nameByTeam = new Map(data.teams.map((t) => [t.teamId, t]))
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
      <div className="flex items-center justify-between">
        <p className="text-xs font-body text-text-faint">
          <span className="font-semibold text-green-primary">{data.standings.length}</span> /{" "}
          {data.teams.length} teams have at least one score
        </p>
        <a
          href={`/api/admin/impact-lab/judging/export?cohort=${cohort}`}
          className="flex items-center gap-1.5 rounded border border-border-default bg-bg-elevated px-3 py-1.5 text-[11px] font-body text-text-dim hover:bg-bg-elevated"
        >
          <Download className="h-3 w-3" /> Download results CSV
        </a>
      </div>

      {/* The program promises a per-track winner AND an overall champion — the
          ranked table below answers "who scored highest overall", not "who won
          Kilimo", so both need their own surface rather than making someone
          eyeball it off the full list at 5am. */}
      {champion && (
        <div className="flex items-center gap-3 rounded-lg border border-amber/40 bg-amber/10 p-4">
          <Trophy className="h-6 w-6 shrink-0 text-amber" />
          <div>
            <p className="text-[10px] font-body uppercase tracking-wider text-amber">
              Overall champion
            </p>
            <p className="text-base font-body font-bold text-text-primary">{champion.teamName}</p>
            <p className="text-[11px] font-body text-text-dim">
              {champion.track} · {champion.average}/{rubric.totalOutOf} · {champion.judgeCount} judge
              {champion.judgeCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      )}

      {winners.length > 0 && (
        <div>
          <p className="mb-2 text-[10px] font-body uppercase tracking-wider text-text-faint">
            Track winners
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {winners.map((w) => (
              <div
                key={w.track}
                className={`rounded-lg border p-3 ${
                  w.teamId === champion?.teamId
                    ? "border-amber/40 bg-amber/5"
                    : "border-border-default bg-bg-secondary"
                }`}
              >
                <p className="truncate text-[9px] font-body uppercase tracking-wider text-text-faint">
                  {w.track}
                </p>
                <p className="mt-0.5 truncate text-[12px] font-body font-semibold text-text-primary">
                  {w.teamName}
                </p>
                <p className="text-[11px] font-body text-green-primary">{w.average}/{rubric.totalOutOf}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {unscored.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-red/30 bg-red/10 p-3 text-[11px] font-body text-red"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Not yet scored by any judge:{" "}
            {/* Team names were not unique at the Health Lab, so the name alone
                pointed at the wrong team: say which project, or that there is none. */}
            {unscored
              .map((t) =>
                t.submission ? `${t.submission.projectName} (${t.teamName})` : `${t.teamName} (no submission)`
              )
              .join(", ")}
          </span>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-border-default bg-bg-secondary">
        {data.standings.length === 0 ? (
          <p className="p-8 text-center text-sm font-body text-text-faint">No scores recorded yet.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-border-default">
                {[
                  "Rank",
                  "Team",
                  "Project",
                  "Judges",
                  "Average",
                  ...rubric.criteria.map((c: JudgingCriterion) => `${c.label} (judges)`),
                ].map(
                  (h) => (
                    <th
                      key={h}
                      className="whitespace-nowrap px-4 py-3 text-left text-[10px] font-body font-semibold uppercase tracking-wider text-text-faint"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {data.standings.map((s, i) => {
                const team = nameByTeam.get(s.teamId)
                return (
                  <tr key={s.teamId} className="hover:bg-bg-card">
                    <td className="px-4 py-3 text-[11px] font-body text-text-faint">{i + 1}</td>
                    <td className="px-4 py-3 text-[11px] font-body text-text-primary">
                      {team?.teamName ?? s.teamId}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-body text-text-dim">
                      {team?.submission?.projectName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-body text-text-dim">
                      {s.judgeCount}
                    </td>
                    <td className="px-4 py-3 text-[11px] font-body font-semibold text-green-primary">
                      {s.average}
                    </td>
                    {/* Mean, then how many judges reached that criterion.
                        The count is what distinguishes "the panel agreed this
                        was weak" from "one judge of four got that far" — the
                        averages are per-criterion, so a criterion nobody
                        scored shows an em dash rather than a zero that reads
                        as an earned mark. */}
                    {rubric.criteria.map((c: JudgingCriterion) => {
                      const judges = s.criterionJudgeCounts?.[c.key] ?? 0
                      return (
                        <td key={c.key} className="whitespace-nowrap px-4 py-3 text-[11px] font-body text-text-dim">
                          {judges === 0 ? (
                            <span className="text-text-faint">—</span>
                          ) : (
                            <>
                              {s.criterionAverages[c.key] ?? 0}
                              <span className="ml-1 text-text-faint">({judges})</span>
                            </>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
