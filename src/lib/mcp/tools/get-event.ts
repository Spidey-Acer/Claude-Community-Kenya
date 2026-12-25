import { z } from "zod"
import { getEventBySlug } from "@/lib/data"
import { eventSummary } from "./events"
import { readCancelledSlugs } from "./readers"
import { defineTool, slugInput, ToolError } from "./shared"

const strings = (list: unknown[] | undefined) => (list ?? []).filter((v): v is string => typeof v === "string")

export const getEvent = defineTool({
  name: "get_event",
  title: "Get an event",
  description: "Use for one event's description, agenda, highlights and registration link, given its slug. " +
    "Status on-now means it is running past midnight; registration is closed.",
  schema: z.strictObject({ slug: slugInput }),
  async run({ slug }) {
    const event = await getEventBySlug(slug)
    if (!event) throw new ToolError("No event has that slug. Call list_events to see the slugs.")
    const summary = eventSummary(event, await readCancelledSlugs())
    return {
      ...summary,
      description: event.fullDescription ?? event.description,
      agenda: strings(event.agenda),
      highlights: strings(event.highlights),
      registrationLink: summary.registrationOpen ? (event.registrationUrl || event.lumaUrl) : null,
    }
  },
})
