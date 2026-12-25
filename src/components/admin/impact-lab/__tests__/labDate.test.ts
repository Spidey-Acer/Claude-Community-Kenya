import { describe, expect, it } from "vitest"
import { labTime } from "../labDate"

describe("labTime", () => {
  it("writes day, month and 24-hour time in Nairobi", () => {
    expect(labTime("2026-12-25T19:13:00Z")).toBe("25 Dec, 22:13")
  })

  it("moves to the next day after 21:00 UTC", () => {
    expect(labTime("2026-12-31T21:05:00Z")).toBe("1 Jan, 00:05")
  })
})
