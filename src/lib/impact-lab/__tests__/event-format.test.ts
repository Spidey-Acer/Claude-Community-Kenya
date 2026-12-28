import { describe, expect, it } from "vitest"
import { clockLabel, formatForCohort, nairobiTime, SEASON_FINALE_COHORT, segmentAt } from "../event-format"

describe("formatForCohort", () => {
  it("leaves every other event as it was", () => {
    expect(formatForCohort("impact-lab-nairobi-2026-07")).toEqual({
      shortEntry: null,
      privateEntries: false,
      finalistCount: null,
      pitchSeconds: 300,
      pitchSegments: [],
      brief: null,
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
