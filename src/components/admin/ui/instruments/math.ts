/** The arithmetic behind the instruments. Pure: no database, no React. Days are Nairobi days. */
import { eventDayEAT, eventEnd, eventStart } from "@/lib/event-dates"

const DAY = 86_400_000
const EAT = 3 * 3_600_000
export const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export interface DialEvent {
  id: string
  title: string
  city: string
  date: Date
  time: string
  /** As the database stores it. */
  status: string
}

export type MarkState = "done" | "off" | "next" | "later"

/** Geometry, in the dial's 400 by 400 box. */
export const DIAL = { c: 200, ring: 150, lanes: [150, 131, 169, 112], mark: 7, apart: 17 }

export function polar(r: number, deg: number, c = DIAL.c): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180
  const round = (n: number) => Math.round(n * 100) / 100
  return { x: round(c + r * Math.cos(rad)), y: round(c + r * Math.sin(rad)) }
}

/** A clockwise arc from 12 o'clock angles. A whole circle stops just short so it still draws. */
export function arcPath(r: number, from: number, to: number, c = DIAL.c): string {
  const end = Math.min(to, from + 359.99)
  const a = polar(r, from, c)
  const b = polar(r, end, c)
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${end - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`
}

/** Midnight in Nairobi on the first of a month; months past December roll over. */
const monthStart = (year: number, month: number) => new Date(Date.UTC(year, month, 1) - EAT)
const parts = (date: Date) => eventDayEAT(date).split("-").map(Number)
const ends = (e: DialEvent) => eventEnd(e.date, e.time)?.getTime() ?? 0
const starts = (e: DialEvent) => eventStart(e.date, e.time)?.at.getTime() ?? 0

/** The first event that has not ended and is not called off or closed. */
export function nextEvent<T extends DialEvent>(events: T[], now: Date): T | null {
  const ahead = events.filter((e) => e.status !== "CANCELLED" && e.status !== "COMPLETED" && ends(e) > now.getTime())
  return ahead.sort((a, b) => starts(a) - starts(b))[0] ?? null
}

export function dialModel<T extends DialEvent>(events: T[], now: Date) {
  const [year, month] = parts(now)
  const next = nextEvent(events, now)
  // A young year is an empty ring: show the past twelve months until its third event.
  const rolling = events.filter((e) => parts(e.date)[0] === year).length < 3
  let first = monthStart(year, 0)
  if (rolling) {
    // Twelve months that end with this month, or with the next event's month if later.
    const [ny, nm] = next ? parts(next.date) : [year, month]
    const last = Math.min(Math.max((ny - year) * 12 + nm - 1, month - 1), month + 9)
    first = monthStart(year, last - 11)
  }
  const [fy, fm] = parts(first)
  const end = monthStart(fy, fm - 1 + 12)
  const span = end.getTime() - first.getTime()
  const angle = (date: Date) => ((date.getTime() - first.getTime()) / span) * 360

  const months = Array.from({ length: 12 }, (_, i) => {
    const from = angle(monthStart(fy, fm - 1 + i))
    return { label: MONTH[(fm - 1 + i) % 12], from, mid: (from + angle(monthStart(fy, fm + i))) / 2 }
  })

  const placed: { x: number; y: number }[] = []
  const marks = events
    .filter((e) => e.date >= first && e.date < end)
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id))
    .map((event) => {
      // Its real date, at noon. A crowd moves to another lane, and only then along the ring.
      const real = angle(new Date(event.date.getTime() + DAY / 2))
      let spot = { ...polar(DIAL.ring, real), angle: real }
      search: for (let step = 0; step < 180; step++) {
        const turned = real + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * 3
        for (const lane of DIAL.lanes) {
          const point = polar(lane, turned)
          if (placed.every((p) => Math.hypot(p.x - point.x, p.y - point.y) >= DIAL.apart)) {
            spot = { ...point, angle: turned }
            break search
          }
        }
      }
      placed.push(spot)
      const state: MarkState =
        event.status === "CANCELLED" ? "off"
        : event.id === next?.id ? "next"
        : event.status === "COMPLETED" || ends(event) <= now.getTime() ? "done"
        : "later"
      return { ...event, ...spot, state }
    })

  return {
    mode: rolling ? ("rolling" as const) : ("year" as const),
    months,
    marks,
    nextId: next?.id ?? null,
    passed: Math.min(360, Math.max(0, angle(now))),
    /** The window in milliseconds. */
    span,
  }
}

export function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return { d: Math.floor(s / 86_400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }
}

/** Whole-number axis ticks from zero: three or four of them. */
export function niceTicks(max: number): number[] {
  let step = 0
  for (let scale = 1; !step; scale *= 10) step = [1, 2, 5].map((n) => n * scale).find((n) => n * 3 >= max) ?? 0
  return Array.from({ length: Math.max(2, Math.ceil(max / step)) + 1 }, (_, i) => i * step)
}

/** A running total for the last `count` months, carrying everything before them. */
export function monthlyTotals(rows: { month: string; n: number }[], now: Date, count = 12) {
  const [year, month] = parts(now)
  const months = Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7))
  let total = rows.filter((r) => r.month < months[0]).reduce((sum, r) => sum + r.n, 0)
  return months.map((m) => {
    const added = rows.find((r) => r.month === m)?.n ?? 0
    total += added
    return { month: m, label: `${MONTH[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, added, total }
  })
}

const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10)
/** The Monday of a `YYYY-MM-DD` day, as UTC milliseconds. */
const monday = (day: string) => {
  const ms = Date.parse(`${day}T00:00:00Z`)
  return ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY
}

/** Daily rows summed into weeks (Monday first), from the first row to this week. */
export function weeklySeries(rows: { day: string; started: number; finished: number }[], now: Date) {
  if (!rows.length) return []
  const first = Math.min(...rows.map((r) => monday(r.day)))
  const last = monday(eventDayEAT(now))
  const out: { week: string; started: number; finished: number }[] = []
  for (let week = first; week <= last; week += 7 * DAY) {
    const inside = rows.filter((r) => monday(r.day) === week)
    out.push({ week: dayKey(week), started: inside.reduce((n, r) => n + r.started, 0), finished: inside.reduce((n, r) => n + r.finished, 0) })
  }
  return out
}

/** Under 1 week, 1 to 3 weeks, over 3 weeks: the same cuts as the rows' heat. */
export function ageCounts(dates: Date[], now: Date): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0]
  for (const date of dates) {
    const days = (now.getTime() - date.getTime()) / DAY
    out[days >= 21 ? 2 : days >= 7 ? 1 : 0] += 1
  }
  return out
}

/** Whole weeks ending with this one. A day still to come is `null`, not zero. */
export function pulseWeeks(rows: { day: string; n: number }[], now: Date, weeks = 26) {
  const today = eventDayEAT(now)
  const found = new Map(rows.map((r) => [r.day, r.n]))
  const start = monday(today) - (weeks - 1) * 7 * DAY
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = dayKey(start + (w * 7 + d) * DAY)
      return { day, n: day > today ? null : (found.get(day) ?? 0) }
    }),
  )
}

/** 0 for none, else 1 to 4 against the busiest. */
export const level = (value: number, max: number) => (value <= 0 || max <= 0 ? 0 : Math.min(4, Math.ceil((value / max) * 4)))

/** What the countdown's rings light. Past 30 days only the hours ring means anything. */
export function coreRings(ms: number) {
  const { d, h, m, s } = countdown(ms)
  return { days: d, hours: h, minutes: m, seconds: s, far: ms > 30 * DAY }
}

/** Daily rows summed into months, from the first row's month to this one. */
export function monthlySeries(rows: { day: string; started: number; finished: number }[], now: Date) {
  if (!rows.length) return []
  const [year, month] = parts(now)
  let [y, m] = rows.map((r) => r.day).sort()[0].split("-").map(Number)
  const out: { month: string; started: number; finished: number }[] = []
  for (; y < year || (y === year && m <= month); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    const key = `${y}-${String(m).padStart(2, "0")}`
    const inside = rows.filter((r) => r.day.startsWith(key))
    out.push({ month: key, started: inside.reduce((n, r) => n + r.started, 0), finished: inside.reduce((n, r) => n + r.finished, 0) })
  }
  return out
}
