/**
 * Who was announced as a winner. A solo event counts nobody else: a track
 * winner the scores alone chose was never named. Safe to import in the browser.
 */
import type { AnnouncedWinner, ResultsSnapshot } from "./results"

export function announcedWinners({
  overall,
  trackWinners,
}: Pick<ResultsSnapshot, "overall" | "trackWinners">): AnnouncedWinner[] {
  if (overall.length > 0) return overall.map(({ rank, teamId, projectName }) => ({ rank, teamId, projectName }))
  return trackWinners
    .filter((w) => w.basis === "announced")
    .map(({ teamId, projectName }) => ({ rank: 1, teamId, projectName }))
}

/** The announced winners with the person's name off the frozen roster. */
export function namedWinners(
  snapshot: Pick<ResultsSnapshot, "overall" | "trackWinners">,
  teams: readonly { id: string; name: string }[]
): (AnnouncedWinner & { name: string })[] {
  return announcedWinners(snapshot).map((w) => ({ ...w, name: teams.find((t) => t.id === w.teamId)?.name ?? w.projectName }))
}
