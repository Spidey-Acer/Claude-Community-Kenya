import { describe, expect, it } from "vitest"
import { eventStart } from "@/lib/event-dates"
import { ageCounts, coreRings, countdown, dialModel, level, monthlySeries, monthlyTotals, niceTicks, pulseWeeks, weeklySeries, type DialEvent } from "../math"

const at = (day: string) => new Date(`${day}T00:00:00+03:00`)
const event = (id: string, day: string, extra: Partial<DialEvent> = {}): DialEvent => ({ id, title: id, city: "Nairobi", date: at(day), time: "5 PM to 8 PM", status: "UPCOMING", ...extra })
const now = new Date("2026-12-27T09:00:00+03:00")
const year = (n: number) => Array.from({ length: n }, (_, i) => event(`e${i}`, `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(3 + Math.floor(i / 12) * 10).padStart(2, "0")}`))

/** No two marks may cover each other. */
function apart(marks: { x: number; y: number }[], min: number) {
  for (let i = 0; i < marks.length; i++)
    for (let j = i + 1; j < marks.length; j++) expect(Math.hypot(marks[i].x - marks[j].x, marks[i].y - marks[j].y)).toBeGreaterThanOrEqual(min)
}

describe("dialModel", () => {
  it("draws an empty year", () => {
    const d = dialModel([], now)
    expect(d.marks).toEqual([])
    expect(d.nextId).toBeNull()
    expect(d.months).toHaveLength(12)
  })
  it("puts one event at its real date, clockwise from 1 January", () => {
    const d = dialModel([event("a", "2026-04-02"), event("b", "2026-05-02"), event("c", "2026-06-02")], now)
    expect(d.mode).toBe("year")
    expect(d.marks[0].angle).toBeCloseTo((91 / 365) * 360, 0)
    expect(d.passed).toBeCloseTo(360 * (360.4 / 365), 0)
  })
  it("keeps 24 events apart", () => {
    const d = dialModel(year(24), now)
    expect(d.marks).toHaveLength(24)
    apart(d.marks, 16)
  })
  it("keeps neighbouring days, and the same day, apart", () => {
    const d = dialModel([event("a", "2026-06-10"), event("b", "2026-06-11"), event("c", "2026-06-11"), event("d", "2026-12-31"), event("e", "2026-01-01")], now)
    apart(d.marks, 16)
  })
  it("tells done, called off, next and later apart", () => {
    const d = dialModel(
      [event("old", "2026-03-01"), event("off", "2026-12-29", { status: "CANCELLED" }), event("next", "2026-12-31"), event("later", "2026-12-31", { time: "9 PM to 11 PM" })],
      now,
    )
    expect(Object.fromEntries(d.marks.map((m) => [m.id, m.state]))).toEqual({ old: "done", off: "off", next: "next", later: "later" })
    expect(d.nextId).toBe("next")
  })
  it("keeps an event that runs past midnight as next until it ends", () => {
    const overnight = event("f", "2026-12-31", { time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT" })
    expect(dialModel([overnight], new Date("2027-01-01T06:00:00+03:00")).nextId).toBe("f")
    expect(dialModel([overnight], new Date("2027-01-01T09:00:00+03:00")).nextId).toBeNull()
  })
  it("shows twelve rolling months until the year has a third event", () => {
    const jan = new Date("2027-01-10T09:00:00+03:00")
    const d = dialModel([event("a", "2026-05-01"), event("b", "2027-01-20")], jan)
    expect(d.mode).toBe("rolling")
    expect(d.months[0].label).toBe("Feb")
    expect(d.marks.map((m) => m.id)).toEqual(["a", "b"])
  })
})

describe("eventStart", () => {
  it("reads the start in Nairobi time, else the start of the day", () => {
    expect(eventStart(at("2026-12-31"), "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT")?.at.toISOString()).toBe("2026-12-31T14:00:00.000Z")
    expect(eventStart(at("2026-12-31"), "evening")?.at.toISOString()).toBe("2026-12-30T21:00:00.000Z")
  })
})

describe("figures", () => {
  it("splits a countdown", () => {
    expect(countdown(90_061_000)).toEqual({ d: 1, h: 1, m: 1, s: 1 })
    expect(countdown(-5)).toEqual({ d: 0, h: 0, m: 0, s: 0 })
  })
  it("gives 3 to 4 axis ticks from zero that cover the top", () => {
    for (const max of [0, 1, 4, 5, 7, 39, 101, 1234]) {
      const t = niceTicks(max)
      expect(t[0]).toBe(0)
      expect(t.length).toBeGreaterThanOrEqual(3)
      expect(t.length).toBeLessThanOrEqual(4)
      expect(t.at(-1)).toBeGreaterThanOrEqual(max)
      expect(t.every(Number.isInteger)).toBe(true)
    }
  })
  it("runs a total by month, carrying what came before the window", () => {
    const s = monthlyTotals([{ month: "2024-01", n: 3 }, { month: "2026-11", n: 2 }, { month: "2026-12", n: 1 }], now, 3)
    expect(s.map((p) => [p.month, p.added, p.total])).toEqual([["2026-10", 0, 3], ["2026-11", 2, 5], ["2026-12", 1, 6]])
  })
  it("buckets weeks from the first session to today", () => {
    const s = weeklySeries([{ day: "2026-12-14", started: 2, finished: 1 }, { day: "2026-12-16", started: 1, finished: 1 }], now)
    expect(s).toEqual([{ week: "2026-12-14", started: 3, finished: 2 }, { week: "2026-12-21", started: 0, finished: 0 }])
    expect(weeklySeries([], now)).toEqual([])
  })
  it("counts waiting rows by age band", () => {
    const days = (n: number) => new Date(now.getTime() - n * 86_400_000)
    expect(ageCounts([days(0), days(6.9), days(7), days(20), days(21), days(90)], now)).toEqual([2, 2, 2])
    expect(ageCounts([], now)).toEqual([0, 0, 0])
  })
  it("lays out whole weeks ending this week, Monday first", () => {
    const w = pulseWeeks([{ day: "2026-12-21", n: 4 }], new Date("2026-12-23T09:00:00+03:00"), 26)
    expect(w).toHaveLength(26)
    expect(w.at(-1)![0]).toEqual({ day: "2026-12-21", n: 4 })
    expect(w.at(-1)!.at(-1)!.n).toBeNull()
  })
  it("grades an amount into four steps, nothing for none", () => {
    expect([0, 1, 5, 10].map((v) => level(v, 10))).toEqual([0, 1, 2, 4])
    expect(level(1, 1)).toBe(4)
  })
})

describe("the core's rings", () => {
  const H = 3_600_000
  it("lights each ring for what is left", () => {
    expect(coreRings(4 * 24 * H + 10 * H + 30 * 60_000 + 22_000)).toEqual({ days: 4, hours: 10, minutes: 30, seconds: 22, far: false })
    expect(coreRings(-1)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, far: false })
  })
  it("keeps only the hours ring past 30 days", () => {
    expect(coreRings(30 * 24 * H).far).toBe(false)
    expect(coreRings(31 * 24 * H).far).toBe(true)
  })
})

describe("monthlySeries", () => {
  it("sums days into months from the first one to this one", () => {
    const s = monthlySeries([{ day: "2026-05-10", started: 3, finished: 3 }, { day: "2026-05-11", started: 2, finished: 1 }], now)
    expect(s.map((m) => m.month)).toEqual(["2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"])
    expect(s[0]).toEqual({ month: "2026-05", started: 5, finished: 4 })
    expect(monthlySeries([], now)).toEqual([])
  })
})
