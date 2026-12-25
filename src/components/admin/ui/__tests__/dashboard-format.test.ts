import { describe, expect, it } from "vitest"
import { heat, age, weeklyCounts } from "../dashboard-format"

const now = new Date("2026-12-25T12:00:00Z")
const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000)

describe("dashboard figures", () => {
  it("says how long a row has waited", () => {
    expect(age(ago(0.5), now)).toBe("30m")
    expect(age(ago(5), now)).toBe("5h")
    expect(age(ago(72), now)).toBe("3d")
    expect(age(ago(24 * 21), now)).toBe("3w")
  })
  it("buckets rows by week, oldest first, and ignores anything older", () => {
    expect(weeklyCounts([ago(1), ago(2), ago(24 * 8), ago(24 * 90)], now, 3)).toEqual([0, 1, 2])
  })
})

describe("heat", () => {
  const now = new Date("2026-12-25T12:00:00Z")
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000)
  it("turns orange at 7 days and red at 21", () => {
    expect([0, 6.9, 7, 20.9, 21].map((d) => heat(daysAgo(d), now))).toEqual(["calm", "calm", "wait", "wait", "fail"])
  })
})
