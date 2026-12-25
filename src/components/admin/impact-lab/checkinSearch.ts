/** Door-desk search: every typed word must appear somewhere, ignoring case and accents. */

export interface Findable {
  fullName: string
  email: string
  phone?: string | null
  institution?: string | null
  checkedInAt: string | null
}

export type DoorFilter = "all" | "waiting" | "here"

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

export function findAtDoor<T extends Findable>(people: T[], query: string, filter: DoorFilter): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  return people.filter((p) => {
    if (filter === "waiting" && p.checkedInAt) return false
    if (filter === "here" && !p.checkedInAt) return false
    const hay = fold(`${p.fullName} ${p.email} ${p.phone ?? ""} ${p.institution ?? ""}`)
    return words.every((w) => hay.includes(w))
  })
}
