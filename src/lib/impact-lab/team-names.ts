/**
 * Team display names must be unique within a run.
 *
 * Team identity is the id (`team-7`), and every score, submission and review
 * is keyed by it, so a shared name never corrupts the numbers. It does
 * corrupt what people read: the Health Lab (28 Nov 2026) shipped four pairs
 * of teams sharing a name ("Records (flagship) 3", "Clinical and staffing 1",
 * ...), and the admin leaderboard then said "Records (flagship) 3 is not yet
 * scored" while ranking a different "Records (flagship) 3" third. The judge
 * screens, the "not yet scored" list and the results email's place line all
 * print the name, so two teams with one name cannot be told apart anywhere a
 * human looks.
 *
 * The collisions came from three writers that each picked a name without
 * looking at the others:
 * - the track switch (`team/track` route) swapped the label prefix and kept
 *   the per-track number, so "Front desk 1" moving to Clinical became
 *   "Clinical and staffing 1" while the original "Clinical and staffing 1"
 *   still existed;
 * - `addTeam` accepted whatever name an organiser typed;
 * - nothing checked at publish time.
 *
 * Pure: no Prisma, no Next.
 */

interface NamedTeam {
  id: string
  name: string
}

/** Case- and space-insensitive key: "Clinical  1" and "clinical 1" collide. */
export function teamNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase()
}

/** Every name held by more than one team, with the ids holding it (in run order). */
export function findDuplicateTeamNames(
  teams: readonly NamedTeam[]
): { name: string; teamIds: string[] }[] {
  const byKey = new Map<string, { name: string; teamIds: string[] }>()
  for (const team of teams) {
    const key = teamNameKey(team.name)
    const entry = byKey.get(key)
    if (entry) entry.teamIds.push(team.id)
    else byKey.set(key, { name: team.name, teamIds: [team.id] })
  }
  return [...byKey.values()].filter((e) => e.teamIds.length > 1)
}

/** Whether `name` is already taken by a team other than `selfId`. */
export function isTeamNameTaken(
  name: string,
  teams: readonly NamedTeam[],
  selfId?: string
): boolean {
  const key = teamNameKey(name)
  return teams.some((t) => t.id !== selfId && teamNameKey(t.name) === key)
}

/**
 * `name` if no other team holds it, else the same name with the next free
 * number. A matcher-style name ("Clinical and staffing 1") keeps its base and
 * takes the lowest free number in that base ("Clinical and staffing 3"), so
 * the per-track numbering stays readable; any other name gets " 2", " 3", ...
 * appended.
 */
export function nextFreeTeamName(
  name: string,
  teams: readonly NamedTeam[],
  selfId?: string
): string {
  if (!isTeamNameTaken(name, teams, selfId)) return name

  const numbered = name.trim().match(/^(.*\S)\s+(\d+)$/)
  const base = numbered ? numbered[1] : name.trim()
  for (let n = numbered ? 1 : 2; n < 10_000; n++) {
    const candidate = `${base} ${n}`
    if (!isTeamNameTaken(candidate, teams, selfId)) return candidate
  }
  // Unreachable in practice (a run has tens of teams); the id is unique.
  return `${base} (${selfId ?? "new"})`
}

/**
 * Rename every team that shares a name with an EARLIER team in run order, so
 * the first holder keeps its name and each later one takes the next free
 * number. Returns the teams (unchanged objects where nothing moved) and the
 * renames made, for an audit log or a dry run.
 *
 * Earlier-keeps-it is deliberate: the earlier team is the one the matcher
 * created under that name; the later one acquired it by a track switch or a
 * hand-typed add.
 */
export function dedupeTeamNames<T extends NamedTeam>(
  teams: readonly T[]
): { teams: T[]; renames: { teamId: string; from: string; to: string }[] } {
  const out: T[] = []
  const renames: { teamId: string; from: string; to: string }[] = []
  for (const team of teams) {
    // Check against teams already placed AND teams still to come, so a new
    // name never lands on a later team's existing name.
    const others = [...out, ...teams.slice(out.length + 1)]
    if (!isTeamNameTaken(team.name, out, team.id)) {
      out.push(team)
      continue
    }
    const to = nextFreeTeamName(team.name, others, team.id)
    renames.push({ teamId: team.id, from: team.name, to })
    out.push({ ...team, name: to })
  }
  return { teams: out, renames }
}

/**
 * Stable order for team ids, used ONLY to break an exact score tie so two
 * loads never reorder. Numeric-aware, so "team-9" sorts before "team-15";
 * plain `localeCompare` put "team-15" first, which ordered ties by an
 * accident of string comparison rather than by when the team was formed.
 * This is a tie-break, not a judgement: publish readiness reports every tie
 * so an organiser decides it before results go out.
 */
export function compareTeamIds(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true })
}
