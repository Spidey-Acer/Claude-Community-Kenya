/**
 * Pure helpers for the public events list: split into upcoming and past, group
 * the past by month, filter by chip, and decide which action an event offers.
 *
 * Why: "is this event over" must come from the date (`isEventPast`), not the
 * hand-set status, or a finished event left as "registration open" keeps
 * offering a Register button. Every helper here reads that one definition.
 * The clock is read inside `isEventPast` (today in Nairobi), so tests pin it
 * with fake timers instead of passing `now`.
 */

import { formatMonth } from "@/lib/dates"
import { isComingUp, isEventOnNow, isEventPast } from "@/lib/event-dates"
import type { Event } from "@/lib/types"

export type EventAction = "register" | "sold-out" | "ended" | "on-now" | "none"

export interface EventFilterCriteria {
  /** City name, or "all". Compared case-insensitively. */
  city: string
  /** Event type, or "all". */
  type: Event["type"] | "all"
}

export interface MonthGroup {
  key: string
  label: string
  events: Event[]
}

const NAIROBI_TZ = "Africa/Nairobi"
const UNDATED_KEY = "undated"
const MONTH_KEY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: NAIROBI_TZ,
  month: "2-digit",
  year: "numeric",
})

/** Parses `YYYY-MM-DD` as UTC midnight (how the view layer stores it); null if invalid. */
function parseDay(date: string): Date | null {
  const parsed = new Date(`${date}T00:00:00Z`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/**
 * True when the event is over. A completed status always counts, and so does a
 * date that has passed. An unparseable date counts as over: a malformed row
 * must not be advertised as upcoming (the inverse of `isEventPast` alone,
 * which returns false for bad dates).
 */
function isOver(event: Event): boolean {
  if (event.status === "completed" || event.status === "ended") return true
  if (parseDay(event.date) === null) return true
  return isEventPast(event.date, event.time)
}

/** True while an event that runs past midnight is still going on the next day. */
export function isOnNow(event: Event): boolean {
  return !isOver(event) && isEventOnNow(event.date, event.time)
}

/** Epoch ms of the event day; invalid dates sort as the oldest. */
function dayMs(event: Event): number {
  return parseDay(event.date)?.getTime() ?? Number.NEGATIVE_INFINITY
}

/** Three-way compare that returns 0 (not NaN) when both sides are -Infinity. */
function compare(a: number, b: number): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Splits into upcoming (soonest first) and past (newest first). */
export function splitEvents(events: readonly Event[]): { upcoming: Event[]; past: Event[] } {
  const upcoming = events.filter((event) => !isOver(event)).sort((a, b) => compare(dayMs(a), dayMs(b)))
  const past = events.filter(isOver).sort((a, b) => compare(dayMs(b), dayMs(a)))
  return { upcoming, past }
}

/** Groups an already-sorted list into consecutive Nairobi-month buckets. */
export function groupByMonth(events: readonly Event[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const event of events) {
    const day = parseDay(event.date)
    const key = day ? monthKey(day) : UNDATED_KEY
    const label = day ? formatMonth(event.date) : "Undated"
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.events.push(event)
    else groups.push({ key, label, events: [event] })
  }
  return groups
}

/** `YYYY-MM` of a date in Nairobi. */
function monthKey(day: Date): string {
  const parts = MONTH_KEY_FORMAT.formatToParts(day)
  const year = parts.find((part) => part.type === "year")?.value ?? ""
  const month = parts.find((part) => part.type === "month")?.value ?? ""
  return `${year}-${month}`
}

/** Applies the city and type chips; "all" matches everything. */
export function filterEvents(
  events: readonly Event[],
  { city, type }: EventFilterCriteria,
): Event[] {
  const wantedCity = city.toLowerCase()
  return events.filter(
    (event) =>
      (wantedCity === "all" || event.city.toLowerCase() === wantedCity) &&
      (type === "all" || event.type === type),
  )
}

/** What the event page and cards should offer, decided by date first. */
export function eventAction(event: Event): EventAction {
  if (isOver(event)) return "ended"
  if (isOnNow(event)) return "on-now"
  if (event.status === "sold-out") return "sold-out"
  // Sold out has returned above, so what is left of coming up is open.
  if (isComingUp(event.status) && (event.registrationUrl || event.lumaUrl)) return "register"
  return "none"
}
