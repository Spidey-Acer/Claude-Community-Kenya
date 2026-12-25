"use client"

import { useEffect, useState } from "react"
import { apiGet } from "./api"
import { waitingByPhase, type PhaseKey } from "./phases"

/**
 * What waits in each phase, read from the routes the tabs already use. Refreshed
 * on an event or tab change; a route that fails just shows no figure.
 */
export function useWaiting(cohort: string, tab: string): Partial<Record<PhaseKey, number>> {
  const [waiting, setWaiting] = useState<Partial<Record<PhaseKey, number>>>({})

  useEffect(() => {
    let active = true
    const read = <T,>(path: string) =>
      apiGet<T>(`/api/admin/impact-lab/${path}?cohort=${cohort}`).catch(() => null)
    void Promise.all([
      read<{ checkedInAt: string | null }[]>("participants"),
      read<{ missing: unknown[] }>("submissions"),
      read<{ teams: { teamId: string }[]; standings: { teamId: string; judgeCount?: number }[] }>("judging"),
    ]).then(([participants, submissions, judging]) => {
      if (!active) return
      const scored = new Set(judging?.standings?.filter((s) => s.judgeCount !== 0).map((s) => s.teamId))
      setWaiting(
        waitingByPhase({
          participants,
          teamsWithoutSubmission: submissions?.missing?.length ?? null,
          teamsUnscored: judging?.teams ? judging.teams.filter((t) => !scored.has(t.teamId)).length : null,
        })
      )
    })
    return () => {
      active = false
    }
  }, [cohort, tab])

  return waiting
}
