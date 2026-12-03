/**
 * Pure view logic for the Teams tab: filtering, labels and the messages shown
 * when a two-step write half-succeeds. Kept free of React so it can be unit
 * tested in the repo's node-only vitest setup.
 */

/** The fields of a team the Teams tab reads (a subset of the matcher's `Team`). */
export interface TeamView {
  id: string
  name: string
  memberIds: string[]
  table?: number | null
  trackKey?: string
}

/** The fields of a participant the Teams tab reads. */
export interface PersonView {
  id: string
  fullName: string
  email: string
  primaryRole: string
  checkedInAt: string | null
}

/** Value of the sentinel `<option>` meaning "take this person off their team". */
export const REMOVE_OPTION = "__remove__"

/** "Table 4" for a numeric table, otherwise null (never "Table undefined"). */
export function tableLabel(table: number | null | undefined): string | null {
  return typeof table === "number" && Number.isFinite(table) ? `Table ${table}` : null
}

/** Whether a person matches the (already trimmed, lowercased) filter. */
export function personMatches(person: PersonView | undefined, filter: string): boolean {
  if (filter === "") return true
  if (!person) return false
  return `${person.fullName} ${person.primaryRole}`.toLowerCase().includes(filter)
}

/** A team plus the member ids that survive the current name filter. */
export interface FilteredTeam {
  team: TeamView
  memberIds: string[]
}

/**
 * Apply the name filter to teams: a team stays if its own name matches (and
 * then shows all members) or if any member matches (and then shows only those).
 */
export function filterTeams(
  teams: TeamView[],
  people: Map<string, PersonView>,
  rawFilter: string
): FilteredTeam[] {
  const filter = rawFilter.trim().toLowerCase()
  if (filter === "") return teams.map((team) => ({ team, memberIds: team.memberIds }))
  return teams.flatMap((team) => {
    if (team.name.toLowerCase().includes(filter)) return [{ team, memberIds: team.memberIds }]
    const memberIds = team.memberIds.filter((id) => personMatches(people.get(id), filter))
    return memberIds.length > 0 ? [{ team, memberIds }] : []
  })
}

/** Unassigned ids that match the name filter. */
export function filterUnassigned(
  unassignedIds: string[],
  people: Map<string, PersonView>,
  rawFilter: string
): string[] {
  const filter = rawFilter.trim().toLowerCase()
  return unassignedIds.filter((id) => personMatches(people.get(id), filter))
}

/** Shown when the participant was created but the follow-up placement failed. */
export function partialFailureMessage(fullName: string, reason: string): string {
  return `Added ${fullName} but couldn't place them: ${reason} — they're in Unassigned`
}

/** Minimal client-side check for the new-person form; returns an error or null. */
export function validateNewPerson(draft: {
  fullName: string
  email: string
  primaryRole: string
}): string | null {
  if (draft.fullName.trim() === "") return "Full name is required"
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) return "Enter a valid email address"
  if (draft.primaryRole.trim() === "") return "Primary role is required"
  return null
}
