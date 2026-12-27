/**
 * When an event is over — one definition, shared by every surface.
 *
 * This exists because the answer was previously computed in four places that
 * disagreed. `getUpcomingEvents()` filtered on the stored date; the two event
 * detail components and the events listing each tested `status` alone. Status
 * is set by hand in admin, so a finished event left as UPCOMING vanished from
 * the homepage (date-filtered) while its own detail page went on offering
 * "Register Now" — the list was date-true and the detail page was status-true.
 *
 * Pure and dependency-free on purpose: `lib/data.ts` imports Prisma, so a
 * predicate living there could never be called from the client components that
 * need it. Everything here works on both a Prisma `Date` and the
 * "YYYY-MM-DD" string `mapPrismaEvent` hands to the view layer.
 */

import type { Event as EventRow } from "@/generated/prisma/client"
import type { Event } from "@/lib/types"

/** East Africa Time is UTC+3 year-round — no DST to account for. */
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/** How many days after its date an event's stored time may say it ends. */
export const MAX_DAYS_PAST_DATE = 2

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]

/**
 * The end in "... to 8 AM Fri 1 Jan EAT", however a person writes it: after
 * "to", "till", "until" or a dash; a 12-hour time ("8 AM", "8:00 a.m.") or a
 * 24-hour one ("08:00"); then the day as "1 Jan" or "January 1st", with or
 * without the weekday.
 */
const NAMED_END = new RegExp(
  [
    String.raw`(?:\b(?:to|till|until)\b|[-–—])\s*`,
    // Groups: 12-hour hour, minutes, "a" or "p"; else 24-hour hour, minutes.
    String.raw`(?:(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s?m\b\.?|([01]?\d|2[0-3]):([0-5]\d))`,
    String.raw`,?\s*(?:on\s+)?(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\b\.?,?\s*)?`,
    // Groups: day then month; else month then day.
    String.raw`(?:(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTHS.join("|")})|(${MONTHS.join("|")})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b)`,
  ].join(""),
  "gi",
)

/**
 * The start in "5 PM Thu 31 Dec to ...": a time the text opens with, after at
 * most "from", a weekday and a date. A bare hour ("5-8 pm") is not read.
 */
const NAMED_START = new RegExp(
  [
    String.raw`^\s*(?:from\s+)?(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\b\.?,?\s*)?`,
    String.raw`(?:\d{1,2}\s+(?:${MONTHS.join("|")})[a-z]*\b,?\s*)?`,
    // Groups: 12-hour hour, minutes, "a" or "p"; else 24-hour hour, minutes.
    String.raw`(?:(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s?m\b|([01]?\d|2[0-3]):([0-5]\d))`,
  ].join(""),
  "i",
)

/** A time that closes a range: after "to", "till", "until" or a dash. */
const CLOCK_END = new RegExp(
  [
    String.raw`(?:\b(?:to|till|until)\b|[-–—])\s*`,
    String.raw`(?:(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?\s?m\b\.?|([01]?\d|2[0-3]):([0-5]\d))`,
  ].join(""),
  "gi",
)

/** A date right after that time, as "Sun 20 Dec" or "December 20". */
const LEADING_DATE = new RegExp(
  [
    String.raw`^,?\s*(?:on\s+)?(?:(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\b\.?,?\s*)?`,
    String.raw`(?:(\d{1,2})(?:st|nd|rd|th)?\s+(${MONTHS.join("|")})|(${MONTHS.join("|")})[a-z]*\.?\s+(\d{1,2}))`,
  ].join(""),
  "i",
)

/** When the time text says the event starts, or null when it does not say readably. */
function namedStart(day: number, time: string): number | null {
  const match = NAMED_START.exec(time)
  if (!match) return null
  const [, hour, minute, half, hour24, minute24] = match
  if (half && (Number(hour) < 1 || Number(hour) > 12)) return null
  const hours = half ? (Number(hour) % 12) + (half.toLowerCase() === "p" ? 12 : 0) : Number(hour24)
  const minutes = Number((half ? minute : minute24) ?? 0)
  return day + hours * HOUR_MS + minutes * 60 * 1000 - EAT_OFFSET_MS
}

/** Midnight UTC of the event's day in epoch ms; NaN when the date cannot be read. */
function dayStart(date: string | Date): number {
  if (typeof date === "string") return Date.parse(`${date}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? Number.NaN : Date.parse(`${eventDayEAT(date)}T00:00:00Z`)
}

/** The later-day end the time text names, or null when it names none that can be read. */
function namedEnd(day: number, time: string): number | null {
  for (const match of time.matchAll(NAMED_END)) {
    const [, hour, minute, half, hour24, minute24, dayFirst, monthAfter, monthFirst, dayAfter] = match
    if (half && (Number(hour) < 1 || Number(hour) > 12)) continue
    const hours = half ? (Number(hour) % 12) + (half.toLowerCase() === "p" ? 12 : 0) : Number(hour24)
    const minutes = Number((half ? minute : minute24) ?? 0)
    const dayOfMonth = Number(dayFirst ?? dayAfter)
    const month = (monthAfter ?? monthFirst).toLowerCase()
    for (let after = 1; after <= MAX_DAYS_PAST_DATE; after++) {
      const end = new Date(day + after * DAY_MS)
      if (end.getUTCDate() === dayOfMonth && MONTHS[end.getUTCMonth()] === month) {
        return end.getTime() + hours * HOUR_MS + minutes * 60 * 1000 - EAT_OFFSET_MS
      }
    }
  }
  return null
}

/**
 * The end a same-day text gives ("4 PM to 7 PM"), or null. It must fall after
 * the start, or after noon when no start is read, and name no other day.
 */
function sameDayEnd(day: number, start: number | null, time: string): number | null {
  const match = [...time.matchAll(CLOCK_END)].at(-1)
  if (!match) return null
  const [whole, hour, minute, half, hour24, minute24] = match
  if (half && (Number(hour) < 1 || Number(hour) > 12)) return null
  const named = LEADING_DATE.exec(time.slice(match.index + whole.length))
  if (named) {
    const own = new Date(day)
    const dayOfMonth = Number(named[1] ?? named[4])
    const month = (named[2] ?? named[3]).toLowerCase()
    if (own.getUTCDate() !== dayOfMonth || MONTHS[own.getUTCMonth()] !== month) return null
  }
  const hours = half ? (Number(hour) % 12) + (half.toLowerCase() === "p" ? 12 : 0) : Number(hour24)
  const end = day + hours * HOUR_MS + Number((half ? minute : minute24) ?? 0) * 60 * 1000 - EAT_OFFSET_MS
  return end > (start ?? day + 12 * HOUR_MS - EAT_OFFSET_MS) ? end : null
}

/**
 * `from` to `end` is when the event is on; without a readable start it is on
 * only from the Nairobi midnight that closes its day. `closes` is when its day
 * is over: that midnight, or a later day's end the text names.
 */
function eventBounds(date: string | Date, time?: string | null): { from: number; end: number; closes: number } | null {
  const day = dayStart(date)
  if (Number.isNaN(day)) return null
  const midnight = day + DAY_MS - EAT_OFFSET_MS
  const start = time ? namedStart(day, time) : null
  const later = time ? namedEnd(day, time) : null
  const end = later ?? (time ? sameDayEnd(day, start, time) : null) ?? midnight
  return { from: start ?? midnight, end, closes: later ?? midnight }
}

/**
 * When an event ends: the end its time text gives, on its own day or a later
 * one ("to 8 AM Fri 1 Jan"), else the midnight that closes its day. Null when
 * the date cannot be read.
 */
export function eventEnd(date: string | Date, time?: string | null): Date | null {
  const bounds = eventBounds(date, time)
  return bounds && new Date(bounds.end)
}

/**
 * When an event starts: the start its time text gives, else the Nairobi
 * midnight that opens its day (`timed` false). Null when the date cannot be read.
 */
export function eventStart(date: string | Date, time?: string | null): { at: Date; timed: boolean } | null {
  const day = dayStart(date)
  if (Number.isNaN(day)) return null
  const start = time ? namedStart(day, time) : null
  return { at: new Date(start ?? day - EAT_OFFSET_MS), timed: start !== null }
}

/**
 * True while the attending card and the guest lookup are open: all of the
 * event's day, and on to a later day's end. They outlast a same-day end.
 */
export function isEventDayOpen(date: string | Date, time?: string | null): boolean {
  const bounds = eventBounds(date, time)
  return bounds === null || Date.now() < bounds.closes
}

/** A stored Nairobi midnight can still be the previous day in UTC. */
export function eventDayEAT(date: Date): string {
  return new Date(date.getTime() + EAT_OFFSET_MS).toISOString().slice(0, 10)
}

/**
 * The instant of midnight-today in Nairobi, as a UTC Date.
 *
 * Events store `date` as the day (time lives in the separate `time` string),
 * so comparing against `now` would drop a same-day event the moment the clock
 * passed its stored midnight — the site would stop advertising tonight's
 * meetup on the morning of the meetup. Start-of-day keeps it listed until the
 * day is genuinely over.
 */
export function startOfTodayEAT(): Date {
  const eatNow = new Date(Date.now() + EAT_OFFSET_MS)
  return new Date(
    Date.UTC(eatNow.getUTCFullYear(), eatNow.getUTCMonth(), eatNow.getUTCDate()) -
      EAT_OFFSET_MS,
  )
}

/**
 * True once the event has ended (see `eventEnd`).
 *
 * UTC midnight falls within the same Nairobi calendar day, so the day
 * string and the Prisma `Date` it came from give the same answer. An
 * unparseable date returns false — a malformed row should not silently
 * retire a live event.
 */
export function isEventPast(date: string | Date, time?: string | null): boolean {
  const bounds = eventBounds(date, time)
  return bounds !== null && Date.now() >= bounds.end
}

/** True from the event's start, when its time text gives one, until its end. */
export function isEventOnNow(date: string | Date, time?: string | null): boolean {
  const bounds = eventBounds(date, time)
  return bounds !== null && Date.now() >= bounds.from && Date.now() < bounds.end
}

/**
 * The statuses that count as coming up, as the database stores them. Sold out
 * is one: people are still going.
 */
export const COMING_UP_STATUSES = ["UPCOMING", "REGISTRATION_OPEN", "SOLD_OUT"] as const

const EVENT_STATUS_MAP: Record<EventRow["status"], Event["status"]> = {
  UPCOMING: "upcoming",
  REGISTRATION_OPEN: "registration-open",
  COMPLETED: "completed",
  SOLD_OUT: "sold-out",
  CANCELLED: "ended",
}

/** `COMING_UP_STATUSES`, for the status an `Event` carries in the views. */
export function isComingUp(status: string): boolean {
  return COMING_UP_STATUSES.some((stored) => EVENT_STATUS_MAP[stored] === status)
}

/**
 * Close registration before serializing public props, structured offers or
 * chat context. Only confirmed completions belong in the About timeline.
 */
export function publicEventRegistration(
  row: Pick<EventRow, "date" | "status" | "lumaUrl"> & Partial<Pick<EventRow, "registrationUrl" | "time">>,
): Pick<Event, "date" | "status" | "registrationUrl" | "lumaUrl"> {
  const date = eventDayEAT(row.date)
  const status = EVENT_STATUS_MAP[row.status]
  if (status === "completed") return { date, status }
  if (isEventPast(row.date, row.time)) return { date, status: "ended" }
  if (status === "sold-out" || status === "ended" || isEventOnNow(row.date, row.time)) return { date, status }
  return {
    date,
    status,
    registrationUrl: row.registrationUrl ?? undefined,
    lumaUrl: row.lumaUrl ?? undefined,
  }
}

/**
 * True when the event's stored day is today in Nairobi — used for the
 * Conversations index "Live today" chip. Same UTC-midnight-of-stored-date
 * convention as `isEventPast`, so the two stay consistent with each other:
 * an event can never be both past and live-today.
 */
export function isEventToday(date: string | Date): boolean {
  const day = typeof date === "string" ? new Date(`${date}T00:00:00Z`) : date
  if (Number.isNaN(day.getTime())) return false
  const start = startOfTodayEAT()
  const nextDay = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return day >= start && day < nextDay
}
