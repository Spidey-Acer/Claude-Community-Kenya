import { describe, expect, it } from "vitest"
import { trendRows } from "../summary"

const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const months = [{ month: "2026-05", started: 5, finished: 4 }, { month: "2026-06", started: 0, finished: 0 }]
const week = (i: number, started: number) => ({ week: `2026-05-${String(4 + i).padStart(2, "0")}`, started, finished: 0 })

describe("the trend's bands", () => {
  it("draws months when a long span is mostly empty", () => {
    const t = trendRows(Array.from({ length: 20 }, (_, i) => week(i, i ? 0 : 5)), months, names)
    expect(t.by).toBe("month")
    expect(t.rows.map((r) => r.axis)).toEqual(["May", "Jun"])
  })
  it("keeps weeks, said as people say them, for a short or busy span", () => {
    const t = trendRows([week(0, 5), week(7, 0)], months, names)
    expect(t.by).toBe("week")
    expect(t.rows[0].label).toBe("Week of 4 May")
  })
})
