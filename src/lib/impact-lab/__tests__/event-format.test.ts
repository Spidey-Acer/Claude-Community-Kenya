import { describe, expect, it } from "vitest"
import { clockLabel, formatForCohort, nairobiTime, nairobiWhen, SEASON_FINALE_COHORT, segmentAt } from "../event-format"

describe("formatForCohort", () => {
  it("leaves every other event as it was", () => {
    expect(formatForCohort("impact-lab-nairobi-2026-07")).toEqual({
      shortEntry: null,
      privateEntries: false,
      finalistCount: null,
      pitchSeconds: 300,
      pitchSegments: [],
      brief: null,
      peerVote: null,
    })
  })

  it("has pitch steps that add up to the clock", () => {
    const { pitchSegments, pitchSeconds } = formatForCohort(SEASON_FINALE_COHORT)
    expect(pitchSegments.reduce((sum, s) => sum + s.seconds, 0)).toBe(pitchSeconds)
  })

  it("tells builders what a good answer has, and what each part is worth", () => {
    const hints = formatForCohort(SEASON_FINALE_COHORT).shortEntry?.questions.map((q) => q.hint) ?? []
    expect(hints.map((hint) => hint.match(/^(\d+) of 100\. A good answer /)?.[1])).toEqual(["30", "30", "25", "15"])
  })

  it("stores each answer in its own column", () => {
    const fields = formatForCohort(SEASON_FINALE_COHORT).shortEntry?.questions.map((q) => q.field) ?? []
    expect(new Set(fields).size).toBe(4)
  })
})

describe("segmentAt", () => {
  const { pitchSegments } = formatForCohort(SEASON_FINALE_COHORT)
  it.each([
    [0, 0, 20],
    [19.5, 0, 0.5],
    [20, 1, 60],
    [80, 2, 30],
    [119, 3, 1],
  ])("at %s seconds is on step %s", (elapsed, index, remaining) => {
    expect(segmentAt(pitchSegments, elapsed)).toEqual({ index, remaining })
  })

  it("is over at the end, and null without steps", () => {
    expect(segmentAt(pitchSegments, 120)).toBeNull()
    expect(segmentAt([], 5)).toBeNull()
  })
})

it("writes a clock", () => {
  expect([120, 65, 9, 0, -3].map(clockLabel)).toEqual(["2:00", "1:05", "0:09", "0:00", "0:00"])
})

it("writes a time as it reads in Nairobi", () => {
  expect(nairobiTime("2026-12-31T17:12:00Z")).toBe("8:12 PM")
  expect(nairobiTime("2026-12-31T21:05:00Z")).toBe("12:05 AM")
})

it("names the day of a time that is not today in Nairobi", () => {
  const open = "2026-12-31T14:00:00Z"
  expect(nairobiWhen(open, new Date("2026-12-29T09:00:00Z"))).toBe("on Thursday 31 December at 5 PM")
  expect(nairobiWhen(open, new Date("2026-12-31T06:00:00Z"))).toBe("at 5 PM")
  // 11 PM UTC on the 30th is already the 31st in Nairobi.
  expect(nairobiWhen("2026-12-31T17:30:00Z", new Date("2026-12-30T23:00:00Z"))).toBe("at 8:30 PM")
})
