import { describe, expect, it } from "vitest"
import { openingTab, PHASES, phaseOf, waitingByPhase } from "../phases"
import { findAtDoor } from "../checkinSearch"
import { tabFromQuery } from "../tabUrl"

describe("phases", () => {
  it("places every tab in exactly one phase", () => {
    const keys = PHASES.flatMap((p) => p.tabs.map((t) => t.key))
    expect(new Set(keys).size).toBe(13)
    expect(keys.length).toBe(13)
    for (const k of keys) expect(tabFromQuery(k)).toBe(k)
    expect(phaseOf("checkin")).toBe("doors")
  })
  it("opens the URL's tab before the remembered one", () => {
    expect(openingTab("results", "checkin", tabFromQuery)).toBe("results")
    expect(openingTab(null, "checkin", tabFromQuery)).toBe("checkin")
    expect(openingTab(null, "gone", tabFromQuery)).toBe("participants")
  })
  it("counts only what waits", () => {
    expect(
      waitingByPhase({ participants: [{ checkedInAt: null }, { checkedInAt: "x" }], teamsWithoutSubmission: 0, teamsUnscored: null })
    ).toEqual({ doors: 1 })
  })
})

describe("findAtDoor", () => {
  const people = [
    { fullName: "Nia Ünïcode", email: "nia@example.test", phone: "0700 000 001", checkedInAt: null },
    { fullName: "Baraka Example", email: "b@example.test", checkedInAt: "2026-12-31" },
  ]
  it("matches words in any order, ignoring accents, and by phone", () => {
    expect(findAtDoor(people, "unicode nia", "all")).toHaveLength(1)
    expect(findAtDoor(people, "000 001", "all")[0].email).toBe("nia@example.test")
  })
  it("filters by who is here", () => {
    expect(findAtDoor(people, "", "waiting").map((p) => p.fullName)).toEqual(["Nia Ünïcode"])
    expect(findAtDoor(people, "", "here").map((p) => p.fullName)).toEqual(["Baraka Example"])
  })
})
