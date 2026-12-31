// Two solo builders may well call their build the same thing. That must not
// stop publishing on the night; it must still be clear which one won.

import { describe, expect, it } from "vitest"
import { SEASON_FINALE_COHORT } from "../event-format"
import { tellApartSameNames } from "../same-project-names"

const meta = (names: Record<string, string>) =>
  new Map(Object.entries(names).map(([id, projectName]) => [id, { projectName, track: "Solo builds" }]))
const teams = (names: Record<string, string>) => Object.entries(names).map(([id, name]) => ({ id, name }))
const named = (result: Map<string, { projectName: string }>) => [...result.values()].map((m) => m.projectName)

describe("tellApartSameNames", () => {
  it("adds the builder's name to builds that share one, and only to those", () => {
    const result = tellApartSameNames(
      SEASON_FINALE_COHORT,
      teams({ t1: "Amani Test", t2: "Baraka Made Up", t3: "Cheru Test" }),
      meta({ t1: "Chama Tracker", t2: " chama tracker", t3: "Shamba diary" })
    )
    expect(named(result)).toEqual(["Chama Tracker \u00b7 Amani T.", "chama tracker \u00b7 Baraka U.", "Shamba diary"])
  })

  it("uses the full name when the short one is the same too", () => {
    const result = tellApartSameNames(
      SEASON_FINALE_COHORT,
      teams({ t1: "Amani Test", t2: "Amani Tembo", t3: "Amani Test 2" }),
      meta({ t1: "Chama", t2: "Chama", t3: "Chama" })
    )
    expect(named(result)).toEqual(["Chama \u00b7 Amani Test", "Chama \u00b7 Amani Tembo", "Chama \u00b7 Amani Test 2"])
  })

  it("keeps a one-word name whole", () => {
    const result = tellApartSameNames(SEASON_FINALE_COHORT, teams({ t1: "Amani", t2: "Baraka" }), meta({ t1: "A", t2: "A" }))
    expect(named(result)).toEqual(["A \u00b7 Amani", "A \u00b7 Baraka"])
  })

  it("adds a number only where a generated title is already somebody's title", () => {
    const result = tellApartSameNames(
      SEASON_FINALE_COHORT,
      teams({ t1: "Amani Test", t2: "Ben Doe", t3: "Cheru Test" }),
      meta({ t1: "Tracker", t2: "Tracker", t3: "tracker \u00b7 amani t." })
    )
    expect(named(result)).toEqual(["Tracker \u00b7 Amani T. (2)", "Tracker \u00b7 Ben D.", "tracker \u00b7 amani t."])
  })

  it("changes nothing for a team event", () => {
    const given = meta({ t1: "Chama", t2: "Chama" })
    expect(tellApartSameNames("impact-lab-nairobi-2026-07", teams({ t1: "A B", t2: "C D" }), given)).toBe(given)
  })
})
