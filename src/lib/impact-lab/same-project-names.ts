/**
 * At a solo event two builders may give their builds the same name. Publishing
 * must not stop for that, so each such build carries its builder's name
 * ("Chama Tracker · Amani T.") in the check, the winner list and the snapshot.
 * A solo team is named after its builder, and team names are unique in a run.
 * Team events are returned untouched: there the organiser renames.
 */

import { formatForCohort } from "./event-format"

/** "Amani Test" as "Amani T.". A trailing "2" (a second Amani Test) is not an initial. */
function shortName(name: string): string {
  const [first = "", ...rest] = name.trim().split(/\s+/)
  const last = rest.filter((word) => !/^\d+$/.test(word)).pop()
  return last ? `${first} ${[...last][0].toUpperCase()}.` : first
}

export function tellApartSameNames<Meta extends { projectName: string }>(
  cohort: string,
  teams: readonly { id: string; name: string }[],
  meta: Map<string, Meta>
): Map<string, Meta> {
  if (!formatForCohort(cohort).shortEntry) return meta

  const nameById = new Map(teams.map((t) => [t.id, t.name]))
  const sameName = new Map<string, string[]>()
  for (const [id, { projectName }] of meta) {
    const key = projectName.trim().toLowerCase()
    sameName.set(key, [...(sameName.get(key) ?? []), id])
  }

  const result = new Map(meta)
  // Every title as typed, so a generated one never lands on somebody's own.
  const taken = new Set(sameName.keys())
  for (const ids of sameName.values()) {
    if (ids.length < 2) continue
    const shorts = ids.map((id) => shortName(nameById.get(id) ?? id))
    ids.forEach((id, i) => {
      const unique = shorts.indexOf(shorts[i]) === shorts.lastIndexOf(shorts[i])
      const builder = unique ? shorts[i] : (nameById.get(id) ?? id)
      const own = meta.get(id) as Meta
      const label = `${own.projectName.trim()} · ${builder}`
      let projectName = label
      for (let n = 2; taken.has(projectName.toLowerCase()); n++) projectName = `${label} (${n})`
      taken.add(projectName.toLowerCase())
      result.set(id, { ...own, projectName })
    })
  }
  return result
}
