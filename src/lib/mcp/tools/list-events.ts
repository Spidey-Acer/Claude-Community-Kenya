import { z } from "zod"
import { isEventPast } from "@/lib/event-dates"
import { eventSummary } from "./events"
import { readCancelledSlugs, readEvents, readUpcomingEvents } from "./readers"
import { defineTool, limitInput } from "./shared"

export const listEvents = defineTool({
  name: "list_events",
  title: "List events",
  description: "Use to find upcoming or past Claude Community Kenya events, optionally in one city.",
  schema: z.strictObject({
    when: z.enum(["upcoming", "past", "all"]).default("upcoming"),
    city: z.string().trim().min(1).max(60).optional(),
    limit: limitInput(50).default(20),
  }),
  async run({ when, city, limit }) {
    const all = when === "upcoming" ? await readUpcomingEvents() : await readEvents()
    const events = all
      .filter((e) => when !== "past" || isEventPast(e.date))
      .filter((e) => !city || e.city.toLowerCase() === city.toLowerCase())
      .slice(0, limit)
    const cancelled = await readCancelledSlugs()
    return { events: events.map((e) => eventSummary(e, cancelled)) }
  },
})
