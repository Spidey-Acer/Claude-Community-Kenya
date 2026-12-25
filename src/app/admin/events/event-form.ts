/** The event form's values, and how they become what the event routes take. */
import { eventDayEAT, eventEnd } from "@/lib/event-dates"
import type { Audience, Intent } from "@/lib/karibu/types"

export interface EventRecord {
  id: string
  title: string
  description: string
  fullDescription: string | null
  date: string
  time: string
  venue: string
  city: string
  type: string
  status: string
  host: string | null
  partnerOrg: string | null
  registrationUrl: string | null
  lumaUrl: string | null
  posterUrl: string | null
  featured: boolean
  attendeeCount: number | null
  capacity: number | null
  highlights: string[]
  agenda: string[]
  audiences: Audience[]
  intents: Intent[]
}

export function toForm(event?: EventRecord) {
  return {
    title: event?.title ?? "",
    description: event?.description ?? "",
    fullDescription: event?.fullDescription ?? "",
    // The day in Nairobi: a Nairobi midnight is still the day before in UTC.
    date: event ? eventDayEAT(new Date(event.date)) : "",
    time: event?.time ?? "",
    venue: event?.venue ?? "",
    city: event?.city ?? "",
    type: event?.type ?? "MEETUP",
    status: event?.status ?? "UPCOMING",
    host: event?.host ?? "",
    partnerOrg: event?.partnerOrg ?? "",
    registrationUrl: event?.registrationUrl ?? "",
    lumaUrl: event?.lumaUrl ?? "",
    posterUrl: event?.posterUrl ?? "",
    featured: event?.featured ?? false,
    attendeeCount: event?.attendeeCount?.toString() ?? "",
    capacity: event?.capacity?.toString() ?? "",
    agenda: event?.agenda ?? [],
    highlights: event?.highlights ?? [],
    audiences: event?.audiences ?? [],
    intents: event?.intents ?? [],
  }
}
export type EventValues = ReturnType<typeof toForm>

/** The stored instant moved by whole days, so its time of day is kept. */
function moveToDay(stored: string, day: string): string {
  const shift = Date.parse(`${day}T00:00:00Z`) - Date.parse(`${eventDayEAT(new Date(stored))}T00:00:00Z`)
  return new Date(Date.parse(stored) + shift).toISOString()
}

const isUrl = (value: string) => /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value)

export function validateEvent(v: EventValues): Record<string, string> {
  const errors: Record<string, string> = {}
  if (v.title.trim().length < 3) errors.title = "Give the event a title of 3 characters or more."
  if (v.description.trim().length < 10) errors.description = "Write at least 10 characters."
  if (!v.date) errors.date = "Choose the day."
  if (!v.time.trim()) errors.time = "Say when it starts."
  if (!v.venue.trim()) errors.venue = "Name the venue."
  if (!v.city.trim()) errors.city = "Name the city."
  for (const key of ["registrationUrl", "lumaUrl"] as const) {
    if (v[key].trim() && !isUrl(v[key].trim())) errors[key] = "Use a full address that starts with https://"
  }
  for (const key of ["attendeeCount", "capacity"] as const) {
    if (v[key] && !/^\d+$/.test(v[key])) errors[key] = "Use a whole number."
  }
  return errors
}

/**
 * The body for POST (no `original`) or PATCH. On an edit a cleared field is
 * sent as null, and the date is left out unless the day was changed.
 */
export function toBody(v: EventValues, original?: EventRecord): Record<string, unknown> {
  const empty = original ? null : undefined
  const text = (value: string) => value.trim() || empty
  const count = (value: string) => (value ? parseInt(value, 10) : empty)
  let date: string | undefined
  if (!original) date = new Date(v.date).toISOString()
  else if (v.date !== eventDayEAT(new Date(original.date))) date = moveToDay(original.date, v.date)
  return {
    title: v.title,
    description: v.description,
    fullDescription: text(v.fullDescription),
    date,
    time: v.time,
    venue: v.venue,
    city: v.city,
    type: v.type,
    status: v.status,
    host: text(v.host),
    partnerOrg: text(v.partnerOrg),
    registrationUrl: text(v.registrationUrl),
    lumaUrl: text(v.lumaUrl),
    posterUrl: text(v.posterUrl),
    featured: v.featured,
    attendeeCount: count(v.attendeeCount),
    capacity: count(v.capacity),
    agenda: v.agenda.map((s) => s.trim()).filter(Boolean),
    highlights: v.highlights.map((s) => s.trim()).filter(Boolean),
    audiences: v.audiences,
    intents: v.intents,
  }
}

/** Minutes after midnight for each clock time the text names. */
function clockTimes(text: string): number[] {
  return Array.from(text.matchAll(/\b(\d{1,2})(?::([0-5]\d))?\s*([ap])\.?m\b|\b([01]?\d|2[0-3]):([0-5]\d)\b/gi), (m) =>
    m[3] ? ((Number(m[1]) % 12) + (m[3].toLowerCase() === "p" ? 12 : 0)) * 60 + Number(m[2] ?? 0) : Number(m[4]) * 60 + Number(m[5]),
  )
}

const shortDay = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "").replace("Sept", "Sep")

/**
 * A warning when the time text reads as ending the next day but the site would
 * not read it so, and would call the event over at midnight.
 */
export function overnightWarning(date: string, time: string): string | null {
  if (!date || !time) return null
  const times = clockTimes(time)
  const last = times[times.length - 1]
  const overnight = /overnight|next day|tomorrow/i.test(time) || (times.length > 1 && last > 0 && last <= times[0])
  if (!overnight) return null
  const read = eventEnd(date, time)
  const plain = eventEnd(date)
  if (!read || !plain || read > plain) return null
  const start = new Date(`${date}T00:00:00Z`)
  const next = new Date(start.getTime() + 86_400_000)
  return `The site will end this event at midnight. For an end the next day write it like "6 PM ${shortDay(start)} to 2 AM ${shortDay(next)} EAT".`
}
