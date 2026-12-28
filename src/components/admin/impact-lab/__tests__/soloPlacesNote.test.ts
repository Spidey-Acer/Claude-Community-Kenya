import { describe, expect, it } from "vitest"
import { soloPlacesNote } from "../results/shared"

const team = (teamId: string, teamName: string) => ({ teamId, teamName, track: "Solo builds", memberCount: 1, submission: null })
const teams = [team("t1", "Amani Test"), team("t2", "Baraka Made Up")]

describe("the warning for fewer than three places at a solo event", () => {
  it("names the one place that will be published", () => {
    expect(soloPlacesNote(["t1"], teams)).toBe("1 place will be published: 1st place, Amani Test. Nobody else is named.")
  })

  it("names both places in announced order", () => {
    expect(soloPlacesNote(["t2", "t1"], teams)).toBe(
      "2 places will be published: 1st place, Baraka Made Up; 2nd place, Amani Test. Nobody else is named."
    )
  })

  it("says nobody is named with none selected", () => {
    expect(soloPlacesNote([], teams)).toBe("No places will be published, so nobody is named. Confirm this is intended.")
  })
})
