import { isEventPast } from "@/lib/event-dates"
import type { Event } from "@/lib/types"
import { page } from "./shared"

/** The fields an event may show. Built one by one: never spread the reader's object. */
export function eventSummary(event: Event) {
  return {
    slug: event.slug,
    title: event.title,
    date: event.date,
    time: event.time,
    venue: event.venue,
    city: event.city,
    type: event.type,
    registrationOpen: event.status === "registration-open" && !isEventPast(event.date),
    page: page(`/events/${event.slug}`),
  }
}
