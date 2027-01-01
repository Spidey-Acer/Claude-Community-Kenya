/**
 * The builders' vote: everyone who sent an entry picks their top entries,
 * never their own, and the organiser makes the final call from the totals.
 *
 * Stored inside the final run's `result` JSON under `vote`, beside `finals`
 * and `judges`, for the reason those are: a builder is a team in that JSON,
 * with no table for a foreign key to point at, and no migration is needed.
 *
 * Pure (no Prisma, no Next, no clock) so the rules can be asserted by fixtures.
 */

export interface Ballot {
  /** Team ids, first pick first. */
  picks: string[]
  /** ISO time it was last sent. */
  at: string
}

export interface PeerVote {
  openAt: string
  closeAt: string
  /** By the voter's team id, which is what makes it one ballot each. */
  ballots: Record<string, Ballot>
  /**
   * Whether each builder lets the other builders read their answers. Absent
   * means not asked yet. Entries were sent on the promise that only judges and
   * organisers read them, so nothing is shown until its builder says so here.
   */
  shared: Record<string, boolean>
  /** Entries an organiser took off the ballot. Their builders cannot vote either. */
  excluded: string[]
}

export type VotePhase = "before" | "open" | "closed"

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const isTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value))
const isIds = (value: unknown): value is string[] => Array.isArray(value) && value.every((id) => typeof id === "string")

/** `result.vote`, defensively: no readable times means no vote was set up. */
export function extractVote(result: unknown): PeerVote | null {
  const raw = isObject(result) ? result.vote : null
  if (!isObject(raw) || !isTime(raw.openAt) || !isTime(raw.closeAt)) return null
  const ballots: Record<string, Ballot> = {}
  for (const [id, ballot] of Object.entries(isObject(raw.ballots) ? raw.ballots : {})) {
    if (isObject(ballot) && isIds(ballot.picks) && isTime(ballot.at)) ballots[id] = { picks: ballot.picks, at: ballot.at }
  }
  const shared = Object.fromEntries(
    Object.entries(isObject(raw.shared) ? raw.shared : {}).filter((e): e is [string, boolean] => typeof e[1] === "boolean")
  )
  return { openAt: raw.openAt, closeAt: raw.closeAt, ballots, shared, excluded: isIds(raw.excluded) ? raw.excluded : [] }
}

export function votePhase(vote: Pick<PeerVote, "openAt" | "closeAt">, now: Date): VotePhase {
  if (now.getTime() >= Date.parse(vote.closeAt)) return "closed"
  return now.getTime() < Date.parse(vote.openAt) ? "before" : "open"
}

/** Entries that can be voted for, and whose builders can vote. */
export function onBallot(entered: readonly string[], vote: Pick<PeerVote, "excluded">): string[] {
  const out = new Set(vote.excluded)
  return entered.filter((id) => !out.has(id))
}

/** How many picks a full ballot has. Fewer only when there are not enough other entries. */
export function picksNeeded(pointsPerPlace: number, ballotSize: number): number {
  return Math.max(0, Math.min(pointsPerPlace, ballotSize - 1))
}

/**
 * Why a ballot cannot be counted, in words for the voter, or null when it can.
 * A full ballot is required: if one pick were allowed, giving a friend your
 * first place and leaving the rest empty would beat voting honestly.
 */
export function ballotProblem(
  voterId: string,
  picks: readonly string[],
  ballot: readonly string[],
  needed: number
): string | null {
  const allowed = new Set(ballot)
  if (!allowed.has(voterId)) return "Your entry is not on the ballot, so it cannot vote. Speak to an organiser."
  if (picks.includes(voterId)) return "You cannot vote for your own build."
  if (new Set(picks).size !== picks.length) return "Pick a different build for each place."
  if (picks.some((id) => !allowed.has(id))) return "One of your picks is no longer on the ballot. Choose another."
  if (picks.length !== needed) return `Pick ${needed} builds, then send your vote.`
  return null
}

export interface VoteStanding {
  teamId: string
  points: number
  /** How many picked it for each place, first place first. */
  places: number[]
}

/** Points per entry, best first. Entries level on points are ordered by first picks, then second. */
export function tally(vote: PeerVote, ballot: readonly string[], points: readonly number[]): VoteStanding[] {
  const rows = new Map(ballot.map((teamId) => [teamId, { teamId, points: 0, places: points.map(() => 0) }]))
  for (const [voterId, { picks }] of Object.entries(vote.ballots)) {
    if (!rows.has(voterId)) continue
    picks.forEach((id, place) => {
      const row = rows.get(id)
      if (!row || id === voterId || points[place] === undefined) return
      row.points += points[place]
      row.places[place] += 1
    })
  }
  return [...rows.values()].sort(
    (a, b) => b.points - a.points || a.places.reduce((d, n, i) => d || b.places[i] - n, 0)
  )
}

/** Entries sharing the most points, or [] when one leads or nobody has voted. */
export function voteTie(table: readonly VoteStanding[]): string[] {
  const best = table[0]?.points ?? 0
  const leaders = table.filter((row) => row.points === best)
  return best > 0 && leaders.length > 1 ? leaders.map((row) => row.teamId) : []
}

/**
 * Entries whose builders' names use the same words in any order, which may be
 * one person entered twice: two entries would be two ballots. Only a hint; an
 * organiser decides.
 */
export function sameNameGroups(entries: readonly { teamId: string; name: string }[]): string[][] {
  const groups = new Map<string, string[]>()
  for (const { teamId, name } of entries) {
    const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/\p{L}+/gu) ?? []
    const key = words.sort().join(" ")
    if (key) groups.set(key, [...(groups.get(key) ?? []), teamId])
  }
  return [...groups.values()].filter((ids) => ids.length > 1)
}
