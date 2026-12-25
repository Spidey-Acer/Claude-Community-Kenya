import { z } from "zod"
import { filterEvents, splitEvents } from "@/lib/events/event-list"
import { eventSummary } from "./events"
import { readCancelledSlugs, readEvents } from "./readers"
import { defineTool, limitInput } from "./shared"

export const listEvents = defineTool({
  name: "list_events",
  title: "List events",
  description:
    "Use to find upcoming or past Claude Community Kenya events, optionally in one city. " +
    "An event running past midnight stays upcoming with status on-now and registration closed. " +
    "Cancelled events are listed under past, marked cancelled. total counts every match; more is true when the limit cut the list.",
  schema: z.strictObject({
    when: z.enum(["upcoming", "past", "all"]).default("upcoming"),
    city: z.string().trim().min(1).max(60).optional(),
    limit: limitInput(50).default(20),
  }),
  async run({ when, city, limit }) {
    const [all, cancelled] = await Promise.all([readEvents(), readCancelledSlugs()])
    const inCity = filterEvents(all, { city: city ?? "all", type: "all" })
    const found = when === "all" ? inCity : splitEvents(inCity)[when]
    return {
      events: found.slice(0, limit).map((e) => eventSummary(e, cancelled)),
      total: found.length,
      more: found.length > limit,
    }
  },
})
