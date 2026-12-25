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

/** The end in "... to 8 AM Fri 1 Jan EAT": hour, minutes, AM or PM, day, month. */
const NAMED_END = new RegExp(
  `\\bto\\s+(\\d{1,2})(?::([0-5]\\d))?\\s*([AP])M\\s+(?:(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*\\s+)?(\\d{1,2})\\s+(${MONTHS.join("|")})`,
  "i",
)

/** Midnight UTC of the event's day in epoch ms; NaN when the date cannot be read. */
function dayStart(date: string | Date): number {
  if (typeof date === "string") return Date.parse(`${date}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? Number.NaN : Date.parse(`${eventDayEAT(date)}T00:00:00Z`)
}

/** The later-day end the time text names, or null when it names none that can be read. */
function namedEnd(day: number, time: string): number | null {
  const match = NAMED_END.exec(time)
  if (!match) return null
  const [, hour, minute = "0", half, dayOfMonth, month] = match
  if (Number(hour) < 1 || Number(hour) > 12) return null
  const hours = (Number(hour) % 12) + (half.toUpperCase() === "P" ? 12 : 0)
  for (let after = 1; after <= MAX_DAYS_PAST_DATE; after++) {
    const end = new Date(day + after * DAY_MS)
    if (end.getUTCDate() === Number(dayOfMonth) && MONTHS[end.getUTCMonth()] === month.toLowerCase()) {
      return end.getTime() + hours * HOUR_MS + Number(minute) * 60 * 1000 - EAT_OFFSET_MS
    }
  }
  return null
}

/** The Nairobi midnight that closes the event's day, and the instant the event ends. */
function eventBounds(date: string | Date, time?: string | null): { midnight: number; end: number } | null {
  const day = dayStart(date)
  if (Number.isNaN(day)) return null
  const midnight = day + DAY_MS - EAT_OFFSET_MS
  return { midnight, end: (time ? namedEnd(day, time) : null) ?? midnight }
}

/**
 * When an event ends. A time text naming a later day ("5 PM Thu 31 Dec to
 * 8 AM Fri 1 Jan EAT") ends it at that moment in Nairobi; anything else ends
 * it with its day. Null when the date cannot be read.
 */
export function eventEnd(date: string | Date, time?: string | null): Date | null {
  const bounds = eventBounds(date, time)
  return bounds && new Date(bounds.end)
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

/** True from the midnight after the event's day until its later end. */
export function isEventOnNow(date: string | Date, time?: string | null): boolean {
  const bounds = eventBounds(date, time)
  return bounds !== null && Date.now() >= bounds.midnight && Date.now() < bounds.end
}

const EVENT_STATUS_MAP: Record<EventRow["status"], Event["status"]> = {
  UPCOMING: "upcoming",
  REGISTRATION_OPEN: "registration-open",
  COMPLETED: "completed",
  SOLD_OUT: "sold-out",
  CANCELLED: "ended",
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
