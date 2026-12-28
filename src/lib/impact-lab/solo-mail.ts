/** What the results mail needs to know about a solo event; undefined for a team event. */
import { namedWinners } from "./announced-winners"
import { formatForCohort } from "./event-format"
import type { ResultsSnapshot } from "./results"

export function soloFor(cohort: string, snapshot: ResultsSnapshot, teams: readonly { id: string; name: string }[]) {
  return formatForCohort(cohort).shortEntry ? { winners: namedWinners(snapshot, teams) } : undefined
}
