/**
 * Team names must be unique within a run. The Health Lab (28 Nov 2026) had
 * four pairs sharing a name; these hold the fix in place.
 */

import { describe, expect, it } from "vitest"
import {
  compareTeamIds,
  dedupeTeamNames,
  findDuplicateTeamNames,
  isTeamNameTaken,
  nextFreeTeamName,
} from "../teams/team-names"

// The Health Lab's real shape: per-track numbering, then track switches that
// kept the number. Names only, no people.
const HEALTH_LAB = [
  { id: "team-3", name: "Records 3" },
  { id: "team-5", name: "Records 5" },
  { id: "team-6", name: "Clinical 1" },
  { id: "team-7", name: "Front desk 2" },
  { id: "team-8", name: "Records 3" },
  { id: "team-11", name: "Clinical 1" },
  { id: "team-12", name: "Front desk 2" },
  { id: "team-15", name: "Records 5" },
]

describe("findDuplicateTeamNames", () => {
  it("finds every shared name with the ids holding it, in run order", () => {
    expect(findDuplicateTeamNames(HEALTH_LAB)).toEqual([
      { name: "Records 3", teamIds: ["team-3", "team-8"] },
      { name: "Records 5", teamIds: ["team-5", "team-15"] },
      { name: "Clinical 1", teamIds: ["team-6", "team-11"] },
      { name: "Front desk 2", teamIds: ["team-7", "team-12"] },
    ])
  })

  it("treats case and spacing as the same name", () => {
    const dups = findDuplicateTeamNames([
      { id: "a", name: "Clinical  1" },
      { id: "b", name: "clinical 1 " },
    ])
    expect(dups).toHaveLength(1)
  })

  it("returns nothing for unique names", () => {
    expect(findDuplicateTeamNames([{ id: "a", name: "A" }, { id: "b", name: "B" }])).toEqual([])
  })
})

describe("nextFreeTeamName", () => {
  const teams = [
    { id: "team-1", name: "Clinical 1" },
    { id: "team-2", name: "Clinical 2" },
    { id: "team-9", name: "Front desk 1" },
  ]

  it("keeps a free name as it is", () => {
    expect(nextFreeTeamName("Clinical 3", teams)).toBe("Clinical 3")
  })

  it("moves a taken numbered name to the lowest free number in its base (the track-switch case)", () => {
    // Front desk 1 switching to Clinical used to become a second "Clinical 1".
    expect(nextFreeTeamName("Clinical 1", teams, "team-9")).toBe("Clinical 3")
  })

  it("ignores the team's own current name", () => {
    expect(nextFreeTeamName("Clinical 1", teams, "team-1")).toBe("Clinical 1")
  })

  it("appends a number to a taken unnumbered name", () => {
    expect(nextFreeTeamName("Nanak", [{ id: "x", name: "Nanak" }])).toBe("Nanak 2")
  })

  it("isTeamNameTaken matches nextFreeTeamName", () => {
    expect(isTeamNameTaken("clinical 2", teams)).toBe(true)
    expect(isTeamNameTaken("Clinical 2", teams, "team-2")).toBe(false)
  })
})

describe("dedupeTeamNames", () => {
  it("leaves the first holder alone and renumbers each later one, never onto another team's name", () => {
    const { teams, renames } = dedupeTeamNames(HEALTH_LAB)
    expect(findDuplicateTeamNames(teams)).toEqual([])
    expect(renames).toEqual([
      { teamId: "team-8", from: "Records 3", to: "Records 1" },
      { teamId: "team-11", from: "Clinical 1", to: "Clinical 2" },
      { teamId: "team-12", from: "Front desk 2", to: "Front desk 1" },
      { teamId: "team-15", from: "Records 5", to: "Records 2" },
    ])
    // Everything but the name is untouched.
    expect(teams.map((t) => t.id)).toEqual(HEALTH_LAB.map((t) => t.id))
  })

  it("does not rename onto a name a LATER team already holds", () => {
    const { teams } = dedupeTeamNames([
      { id: "a", name: "T 1" },
      { id: "b", name: "T 1" },
      { id: "c", name: "T 2" },
    ])
    expect(teams.map((t) => t.name)).toEqual(["T 1", "T 3", "T 2"])
  })

  it("is a no-op on unique names", () => {
    const input = [{ id: "a", name: "A" }]
    expect(dedupeTeamNames(input)).toEqual({ teams: input, renames: [] })
  })
})

describe("compareTeamIds", () => {
  it("orders team ids numerically, so team-9 comes before team-15", () => {
    expect(["team-15", "team-9", "team-10"].sort(compareTeamIds)).toEqual(["team-9", "team-10", "team-15"])
  })
})
