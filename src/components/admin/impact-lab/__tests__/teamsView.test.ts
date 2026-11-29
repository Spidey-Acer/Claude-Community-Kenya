import { describe, expect, it } from "vitest"

import {
  filterTeams,
  filterUnassigned,
  partialFailureMessage,
  tableLabel,
  validateNewPerson,
  type PersonView,
  type TeamView,
} from "../teamsView"

function person(id: string, fullName: string, primaryRole = "Builder"): PersonView {
  return { id, fullName, email: `${id}@x.org`, primaryRole, checkedInAt: null }
}

const people = new Map([
  ["p1", person("p1", "Amina Otieno")],
  ["p2", person("p2", "Brian Kamau", "Designer")],
])
const teams: TeamView[] = [
  { id: "t1", name: "Table 1", memberIds: ["p1", "p2"] },
  { id: "t2", name: "Mavuno", memberIds: [] },
]

describe("tableLabel", () => {
  it("labels numeric tables and never prints undefined", () => {
    expect(tableLabel(4)).toBe("Table 4")
    expect(tableLabel(undefined)).toBeNull()
    expect(tableLabel(null)).toBeNull()
  })
})

describe("filterTeams", () => {
  it("returns everything for an empty filter", () => {
    expect(filterTeams(teams, people, "  ")).toHaveLength(2)
  })

  it("keeps only matching members and drops teams with no match", () => {
    const out = filterTeams(teams, people, "amina")
    expect(out).toHaveLength(1)
    expect(out[0].memberIds).toEqual(["p1"])
  })

  it("keeps a team whose own name matches with all members", () => {
    const out = filterTeams(teams, people, "table 1")
    expect(out[0].memberIds).toEqual(["p1", "p2"])
  })
})

describe("filterUnassigned", () => {
  it("filters by name or role", () => {
    expect(filterUnassigned(["p1", "p2"], people, "design")).toEqual(["p2"])
  })
})

describe("partialFailureMessage", () => {
  it("names the person, the reason and where they ended up", () => {
    expect(partialFailureMessage("Zawadi", "That team is already full")).toBe(
      "Added Zawadi but couldn't place them: That team is already full — they're in Unassigned"
    )
  })
})

describe("validateNewPerson", () => {
  it("requires name, a valid email and a role", () => {
    expect(validateNewPerson({ fullName: "", email: "a@b.co", primaryRole: "x" })).toMatch(/name/i)
    expect(validateNewPerson({ fullName: "A", email: "nope", primaryRole: "x" })).toMatch(/email/i)
    expect(validateNewPerson({ fullName: "A", email: "a@b.co", primaryRole: " " })).toMatch(/role/i)
    expect(validateNewPerson({ fullName: "A", email: "a@b.co", primaryRole: "x" })).toBeNull()
  })
})
