const HOUR = 3_600_000
const DAY = 24 * HOUR

/** How long something has waited: `40m`, `5h`, `3d`, `6w`. */
export function age(from: Date, now: Date): string {
  const ms = Math.max(0, now.getTime() - from.getTime())
  if (ms < HOUR) return `${Math.floor(ms / 60_000)}m`
  if (ms < DAY) return `${Math.floor(ms / HOUR)}h`
  if (ms < 14 * DAY) return `${Math.floor(ms / DAY)}d`
  return `${Math.floor(ms / (7 * DAY))}w`
}

/** Rows per week for the last `weeks` weeks, oldest first. */
export function weeklyCounts(dates: Date[], now: Date, weeks = 8): number[] {
  const counts = new Array<number>(weeks).fill(0)
  for (const date of dates) {
    const back = Math.floor((now.getTime() - date.getTime()) / (7 * DAY))
    if (back >= 0 && back < weeks) counts[weeks - 1 - back] += 1
  }
  return counts
}

/** How hot a waiting row is: under 7 days calm, from 7 waiting, from 21 failing. */
export function heat(from: Date, now: Date): "calm" | "wait" | "fail" {
  const days = (now.getTime() - from.getTime()) / DAY
  if (days >= 21) return "fail"
  return days >= 7 ? "wait" : "calm"
}
