/** The arithmetic of the Impact Lab band. Pure: no database, no React. */

export interface HourPoint {
  label: string
  value: number
}

const HOUR = 3_600_000
const EAT = 3 * HOUR

/**
 * The stages of the night. A solo night is counted in people all the way; a
 * team night changes unit at the third stage, so no loss is written between.
 */
export function flow(solo: boolean, registered: number, checkedIn: number, entries: number, scored: number) {
  return [
    { label: "Registered", value: registered },
    { label: "Checked in", value: checkedIn, gap: "" },
    { label: solo ? "Handed in" : "Teams handed in", value: entries, gap: "" },
    { label: solo ? "Scored" : "Teams scored", value: scored, gap: "" },
  ]
}

/** Rows keyed `YYYY-MM-DD HH` in Nairobi, filled from the first one to this hour. */
export function hourPoints(rows: { hour: string; n: number }[], now: Date): HourPoint[] {
  if (!rows.length) return []
  const at = (key: string) => Date.parse(`${key.replace(" ", "T")}:00:00Z`)
  const found = new Map(rows.map((r) => [at(r.hour), r.n]))
  const first = Math.min(...found.keys())
  const last = Math.floor((now.getTime() + EAT) / HOUR) * HOUR
  return Array.from({ length: (last - first) / HOUR + 1 }, (_, i) => ({
    label: `${new Date(first + i * HOUR).toISOString().slice(11, 13)}:00`,
    value: found.get(first + i * HOUR) ?? 0,
  }))
}

/** A single entry, or a single hour, is a sentence rather than a line. */
export function hourSentence(points: HourPoint[]): string | null {
  const total = points.reduce((n, p) => n + p.value, 0)
  if (points.length > 1 && total > 1) return null
  return `${total} ${total === 1 ? "entry" : "entries"}, from ${points.find((p) => p.value)?.label}.`
}
