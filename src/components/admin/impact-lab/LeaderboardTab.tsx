"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertTriangle, Download, Loader2, Trophy } from "lucide-react"
import { apiGet } from "./api"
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
        <Loader2 className="mx-auto h-5 w-5 animate-spin text-[var(--adm-muted)]" />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-2 text-[13px] font-mono text-[var(--adm-fail)]">
        {error ?? "No data"}
      </div>
    )
  }

  if (!data.finalRunId) {
    return (
      <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">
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
      <p className="p-8 text-center text-sm font-mono text-[var(--adm-fail)]" role="alert">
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
        <p className="text-[13px] font-mono text-[var(--adm-muted)]">
          <span className="font-semibold text-[var(--adm-go)]">{data.standings.length}</span> /{" "}
          {data.teams.length} teams have at least one score
        </p>
        <a
          href={`/api/admin/impact-lab/judging/export?cohort=${cohort}`}
          className="adm-btn"
        >
          <Download className="h-3 w-3" /> Download results CSV
        </a>
      </div>

      {/* The program promises a per-track winner AND an overall champion — the
          ranked table below answers "who scored highest overall", not "who won
          Kilimo", so both need their own surface rather than making someone
          eyeball it off the full list at 5am. */}
      {champion && (
        <div className="flex items-center gap-3 rounded-lg border border-[color-mix(in_srgb,var(--adm-wait)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_10%,transparent)] p-4">
          <Trophy className="h-6 w-6 shrink-0 text-[var(--adm-wait)]" />
          <div>
            <p className="text-[13px] font-mono text-[var(--adm-wait)]">
              Overall champion
            </p>
            <p className="text-base font-mono font-bold text-[var(--adm-text)]">{champion.teamName}</p>
            <p className="text-[13px] font-mono text-[var(--adm-text-2)]">
              {champion.track} · {champion.average}/{rubric.totalOutOf} · {champion.judgeCount} judge
              {champion.judgeCount === 1 ? "" : "s"}
            </p>
          </div>
        </div>
      )}

      {winners.length > 0 && (
        <div>
          <p className="mb-2 text-[13px] font-mono text-[var(--adm-muted)]">
            Track winners
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {winners.map((w) => (
              <div
                key={w.track}
                className={`rounded-lg border p-3 ${
                  w.teamId === champion?.teamId
                    ? "border-[color-mix(in_srgb,var(--adm-wait)_40%,transparent)] bg-[color-mix(in_srgb,var(--adm-wait)_5%,transparent)]"
                    : "border-[var(--adm-line)] bg-[var(--adm-l1)]"
                }`}
              >
                <p className="truncate text-[13px] font-mono text-[var(--adm-muted)]">
                  {w.track}
                </p>
                <p className="mt-0.5 truncate text-[13px] font-mono font-semibold text-[var(--adm-text)]">
                  {w.teamName}
                </p>
                <p className="text-[13px] font-mono text-[var(--adm-go)]">{w.average}/{rubric.totalOutOf}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {unscored.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded border border-[color-mix(in_srgb,var(--adm-fail)_30%,transparent)] bg-[color-mix(in_srgb,var(--adm-fail)_10%,transparent)] p-3 text-[13px] font-mono text-[var(--adm-fail)]"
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

      <div className="overflow-x-auto rounded-lg border border-[var(--adm-line)] bg-[var(--adm-l1)]">
        {data.standings.length === 0 ? (
          <p className="p-8 text-center text-sm font-mono text-[var(--adm-muted)]">No scores recorded yet.</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--adm-line)]">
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
                      className="whitespace-nowrap px-4 py-3 text-left text-[13px] font-mono font-semibold text-[var(--adm-muted)]"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--adm-line)]">
              {data.standings.map((s, i) => {
                const team = nameByTeam.get(s.teamId)
                return (
                  <tr key={s.teamId} className="hover:bg-[var(--adm-l1)]">
                    <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-muted)]">{i + 1}</td>
                    <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-text)]">
                      {team?.teamName ?? s.teamId}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-text-2)]">
                      {team?.submission?.projectName ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-mono text-[var(--adm-text-2)]">
                      {s.judgeCount}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-mono font-semibold text-[var(--adm-go)]">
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
                        <td key={c.key} className="whitespace-nowrap px-4 py-3 text-[13px] font-mono text-[var(--adm-text-2)]">
                          {judges === 0 ? (
                            <span className="text-[var(--adm-muted)]">—</span>
                          ) : (
                            <>
                              {s.criterionAverages[c.key] ?? 0}
                              <span className="ml-1 text-[var(--adm-muted)]">({judges})</span>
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
