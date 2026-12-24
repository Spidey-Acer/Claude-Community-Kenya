/**
 * The shortlist: who pitches, and in what order.
 *
 * Stored inside the final run's `result` JSON under `finals`, beside
 * `onStage` and `judges`, for the reason those are: teams have no table, so
 * there is nothing for a foreign key to point at, and no migration is needed.
 *
 * Pure (no Prisma, no Next, no clock) so the cut can be asserted by fixtures.
 */

import type { TeamStanding } from "./judging"

export interface Finals {
  /** Team ids in pitch order. */
  order: string[]
  /** ISO time the list was last locked. Scores saved after it came from a pitch. */
  lockedAt: string
}

/** `result.finals`, defensively: anything malformed reads as "no list yet". */
export function extractFinals(result: unknown): Finals | null {
  if (typeof result !== "object" || result === null) return null
  const value = (result as { finals?: unknown }).finals
  if (typeof value !== "object" || value === null) return null
  const { order, lockedAt } = value as Record<string, unknown>
  if (!Array.isArray(order) || order.some((id) => typeof id !== "string")) return null
  if (typeof lockedAt !== "string" || lockedAt === "") return null
  return { order: order as string[], lockedAt }
}

/**
 * The entries that make the cut.
 *
 * Everyone level with the last place goes through. Splitting a tie at the cut
 * would mean the team id decides who gets a stage, and with whole-number
 * scores ties there are common. The organiser can still untick someone.
 *
 * @param table Standings, best first (as `standings()` returns them).
 * @param eligible Team ids with an entry to pitch.
 */
export function computeShortlist(
  table: readonly TeamStanding[],
  eligible: ReadonlySet<string>,
  count: number
): string[] {
  const ranked = table.filter((row) => row.judgeCount > 0 && eligible.has(row.teamId))
  if (count <= 0 || ranked.length === 0) return []
  const cut = ranked[Math.min(count, ranked.length) - 1].average
  return ranked.filter((row) => row.average >= cut).map((row) => row.teamId)
}

/**
 * Pitch order for a chosen set. People already on the list keep their place,
 * so swapping one person out mid-pitches does not move everybody else; new
 * ones are shuffled in after them.
 *
 * @param randomInt Returns an integer in [0, max). Injected for tests.
 */
export function pitchOrder(
  previous: readonly string[],
  chosen: readonly string[],
  randomInt: (max: number) => number
): string[] {
  const wanted = new Set(chosen)
  const kept = previous.filter((id) => wanted.has(id))
  const keptIds = new Set(kept)
  const added = [...wanted].filter((id) => !keptIds.has(id))
  for (let i = added.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[added[i], added[j]] = [added[j], added[i]]
  }
  return [...kept, ...added]
}

/** The finalist after the one on stage. With nobody (or a non-finalist) up, the first. */
export function nextFinalist(order: readonly string[], currentTeamId: string | null): string | null {
  const at = currentTeamId ? order.indexOf(currentTeamId) : -1
  return order[at + 1] ?? null
}

/** Finalists sharing the top score, or [] when one person leads. This is what the room votes on. */
export function topTie(table: readonly TeamStanding[], order: readonly string[]): string[] {
  const finalists = new Set(order)
  const ranked = table.filter((row) => row.judgeCount > 0 && finalists.has(row.teamId))
  if (ranked.length < 2) return []
  const best = Math.max(...ranked.map((row) => row.average))
  const leaders = ranked.filter((row) => row.average === best).map((row) => row.teamId)
  return leaders.length > 1 ? leaders : []
}
