import { isEventPast } from "@/lib/event-dates"
import type { Event } from "@/lib/types"
import { page } from "./shared"

export function eventStatus(event: Event, cancelled: ReadonlySet<string>) {
  if (cancelled.has(event.slug)) return "cancelled"
  if (isEventPast(event.date) || event.status === "ended" || event.status === "completed") return "ended"
  return event.status === "registration-open" ? "open" : "upcoming"
}

/** The fields an event may show. Built one by one: never spread the reader's object. */
export function eventSummary(event: Event, cancelled: ReadonlySet<string>) {
  const status = eventStatus(event, cancelled)
  return {
    slug: event.slug,
    title: event.title,
    date: event.date,
    time: event.time,
    venue: event.venue,
    city: event.city,
    type: event.type,
    status,
    registrationOpen: status === "open",
    page: page(`/events/${event.slug}`),
  }
}
