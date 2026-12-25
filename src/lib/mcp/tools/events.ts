import { eventAction, type EventAction } from "@/lib/events/event-list"
import type { Event } from "@/lib/types"
import { page } from "./shared"

const STATUS = { register: "open", "sold-out": "sold-out", ended: "ended", "on-now": "on-now", none: "upcoming" } as const satisfies Record<EventAction, string>

/** What the site offers for this event, in one word. The site shows a cancelled event as ended; say which it was. */
export function eventStatus(event: Event, cancelled: ReadonlySet<string>) {
  return cancelled.has(event.slug) ? "cancelled" : STATUS[eventAction(event)]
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
