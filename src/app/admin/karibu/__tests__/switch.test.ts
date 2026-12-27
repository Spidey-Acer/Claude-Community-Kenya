import { describe, expect, it } from "vitest"
import { switchLine } from "../summary"

const days = [{ day: "2026-05-10" }, { day: "2026-05-11" }]

describe("the Karibu switch line", () => {
  it("says off, and when it was last used", () => {
    expect(switchLine(false, 100, days)).toEqual({ on: false, text: "The welcome questions are switched off. Last used 11 May 2026." })
    expect(switchLine(false, 100, [])).toEqual({ on: false, text: "The welcome questions are switched off. They have never been used." })
  })
  it("says on, with the share only when it is less than everyone", () => {
    expect(switchLine(true, 100, days)).toEqual({ on: true, text: "On" })
    expect(switchLine(true, 10, days)).toEqual({ on: true, text: "On for 10% of visitors" })
  })
  it("treats a share of nobody as off", () => {
    expect(switchLine(true, 0, days).on).toBe(false)
  })
})
