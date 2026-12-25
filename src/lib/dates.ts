/**
 * The one way the site writes a date, in British order and in Nairobi time:
 *
 *   long            31 December 2026
 *   weekday         Thu 31 Dec 2026
 *   short           31 Dec
 *   weekday-short   Thu 31 Dec
 *
 * The names come from the lists below, not from Intl, whose punctuation and
 * "Sept" differ between a server and a browser.
 */

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const
const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000 // EAT, no daylight saving

export type DayStyle = "long" | "weekday" | "short" | "weekday-short"

interface Day {
  weekday: string
  day: number
  month: string
  year: number
}

/** A plain `YYYY-MM-DD` is that day as written; anything else is an instant, read in Nairobi. */
function readDay(value: string | Date): Day | null {
  const plain = typeof value === "string" ? /^(\d{4}-\d{2}-\d{2})$/.exec(value) : null
  const at = new Date(plain ? `${plain[1]}T00:00:00Z` : value)
  if (Number.isNaN(at.getTime())) return null
  // Date turns 30 February into 2 March: that is not the day that was written.
  if (plain && at.toISOString().slice(0, 10) !== plain[1]) return null
  const local = plain ? at : new Date(at.getTime() + NAIROBI_OFFSET_MS)
  return {
    weekday: WEEKDAYS[local.getUTCDay()],
    day: local.getUTCDate(),
    month: MONTHS[local.getUTCMonth()],
    year: local.getUTCFullYear(),
  }
}

/** The date in one of the house forms. Text that is not a date comes back as it was. */
export function formatDay(value: string | Date, style: DayStyle = "long"): string {
  const date = readDay(value)
  if (!date) return typeof value === "string" ? value : ""
  const { weekday, day, month, year } = date
  if (style === "long") return `${day} ${month} ${year}`
  const short = `${day} ${month.slice(0, 3)}`
  if (style === "short") return short
  return style === "weekday" ? `${weekday} ${short} ${year}` : `${weekday} ${short}`
}

/** "November 2026", or "Nov 2026" when short; empty when it is not a date. */
export function formatMonth(value: string | Date, style: "long" | "short" = "long"): string {
  const date = readDay(value)
  if (!date) return ""
  return `${style === "short" ? date.month.slice(0, 3) : date.month} ${date.year}`
}

/** True when an event's stored time already names its day ("5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT"). */
export function timeNamesDay(time: string | undefined, date: string): boolean {
  const day = readDay(date)
  if (!time || !day) return false
  return new RegExp(`\\b${day.day} ${day.month.slice(0, 3)}`, "i").test(time)
}

const MONTH_WORD = MONTHS.map((month) => month.slice(0, 3)).join("|")

/** The stored time with no-break spaces inside "8 AM" and "Fri 1 Jan", so a narrow screen never splits them. */
export function tieTime(time: string): string {
  return time
    .replace(/(\d) (?=[AP]M\b)/gi, "$1\u00a0")
    .replace(new RegExp(`(${WEEKDAYS.join("|")}) (?=\\d)`, "g"), "$1\u00a0")
    .replace(new RegExp(`(\\d) (?=(?:${MONTH_WORD}))`, "g"), "$1\u00a0")
    .replace(/ (?=EAT\b)/g, "\u00a0")
}

/** A report is dated by its event. A publish date is only ever shown with the word. */
export function recapDate(eventDate: string | undefined, publishedAt: string): string {
  return eventDate ? formatDay(eventDate) : `Published ${formatDay(publishedAt)}`
}
