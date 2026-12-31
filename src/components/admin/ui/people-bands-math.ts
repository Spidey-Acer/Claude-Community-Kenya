/** The arithmetic of the People and System bands. Pure: no database, no React. */
import { monthlyTotals, weeklySeries } from "./instruments/math"
import { formatDate } from "@/lib/utils"

const WEEKS = 26

const SHORT = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" })

export interface Point {
  label: string
  /** A shorter name for the ends of an axis. */
  axis?: string
  value: number
}

/** New rows in each of the last twelve Nairobi months. */
export function monthPoints(rows: { month: string; n: number }[], now: Date): Point[] {
  return monthlyTotals(rows, now).map((m) => ({ label: m.label, value: m.added }))
}

/** New rows per week, at most the last 26, ending with this one. Rows are keyed by day. */
export function weekPoints(rows: { day: string; n: number }[], now: Date): Point[] {
  return weeklySeries(rows.map((r) => ({ day: r.day, started: r.n, finished: 0 })), now)
    .slice(-WEEKS)
    .map((w) => ({ label: `Week of ${formatDate(w.week)}`, axis: SHORT.format(new Date(w.week)), value: w.started }))
}

/** The sentence that stands in for a trend with 0 or 1 row in it. */
export function onlyOne(points: Point[], what: string): string | null {
  const total = points.reduce((n, p) => n + p.value, 0)
  if (total > 1) return null
  if (total === 0) return `Nothing ${what}.`
  return `1 ${what}, in ${points.find((p) => p.value)!.label}.`
}

/** The same for the age bands of what is open. */
export function ageSentence(counts: number[]): string | null {
  const total = counts.reduce((n, c) => n + c, 0)
  if (total > 1) return null
  if (total === 0) return "Nothing is open."
  return `1 open, ${["under 1 week", "1 to 3 weeks", "over 3 weeks"][counts.findIndex((c) => c > 0)]} old.`
}

/** Received, decided, approved, with what dropped out written on each step. */
export function flowStages(byStatus: Partial<Record<string, number>>) {
  const of = (status: string) => byStatus[status] ?? 0
  const waiting = of("PENDING") + of("UNDER_REVIEW")
  const approved = of("APPROVED")
  const rejected = of("REJECTED")
  const total = waiting + approved + rejected
  return {
    total,
    stages: [
      { label: "Received", value: total },
      { label: "Decided", value: approved + rejected, gap: waiting ? `${waiting} waiting` : "" },
      { label: "Approved", value: approved, gap: rejected ? `${rejected} rejected` : "" },
    ].map((s, i) => (i ? s : { label: s.label, value: s.value })) as { label: string; value: number; gap?: string }[],
  }
}

/** `SUPER_ADMIN` as "Super admin". */
export function roleRows(rows: { role: string; n: number }[]): Point[] {
  return rows.map((r) => {
    const words = r.role.replace(/_/g, " ").toLowerCase()
    return { label: words.charAt(0).toUpperCase() + words.slice(1), value: r.n }
  })
}
