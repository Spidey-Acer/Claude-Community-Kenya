import { z } from "zod"
import { readEventCohorts, readEvents, readPrivateWinnerPages, readPublished, readRecaps } from "./readers"
import { defineTool, page, slugInput, ToolError } from "./shared"

/**
 * The private night to point at: the one named by event slug or cohort, or,
 * with no event, one published more recently than the newest open recap.
 */
async function privateWinnerPage(event: string | undefined, newestOpen: string | undefined) {
  const pages = await readPrivateWinnerPages()
  if (event) return pages.find((p) => p.slug === event || p.cohort === event)
  const published = (await readPublished()).map((p) => p.cohort)
  const newest = published.find((c) => c === newestOpen || pages.some((p) => p.cohort === c))
  return pages.find((p) => p.cohort === newest)
}

export const getImpactLabResults = defineTool({
  name: "get_impact_lab_results",
  title: "Get Impact Lab results",
  description:
    "Use for the announced winners of a Claude Impact Lab or Build Day. Give the event's slug from list_events, or leave event out for the latest.",
  schema: z.strictObject({ event: slugInput.optional() }),
  async run({ event }) {
    const recaps = await readRecaps()
    const pointer = await privateWinnerPage(event, recaps[0]?.cohort)
    if (pointer) {
      return {
        event: pointer.slug,
        eventName: pointer.title,
        eventPage: page(`/events/${pointer.slug}`),
        note: "The winners of this event are on the event page.",
        otherEvents: recaps.map((r) => ({ event: r.cohort, eventName: r.recap.event.name })),
      }
    }
    const byCohort = event ? recaps.find((r) => r.cohort === event) : recaps[0]
    const cohort = event && !byCohort ? (await readEventCohorts()).get(event) : null
    const found = byCohort ?? recaps.find((r) => r.cohort === cohort)
    if (!found) {
      if (!event) throw new ToolError("No Impact Lab results have been published yet.")
      const known = (await readEvents()).some((e) => e.slug === event)
      throw new ToolError(
        known
          ? `That event exists but has no published results here. See its page: ${page(`/events/${event}`)}`
          : "No event or published results under that name. Call list_events to see the slugs, or leave event out to get the latest results.",
      )
    }
    const eventPath = cohort ? `/events/${event}` : found.recap.event.eventHref
    const { champion, trackWinners } = found.recap
    const championTrack = trackWinners.find((w) => w.projectName === champion?.projectName)?.track ?? null
    return {
      event: found.cohort,
      eventName: found.recap.event.name,
      page: page(`/impact-lab/${found.cohort}`),
      eventPage: eventPath ? page(eventPath) : null,
      note: `Only the overall champion and track winners are listed here.${eventPath ? " The event page may show further placings." : ""}`,
      results: [
        ...(champion ? [{ project: champion.projectName, track: championTrack, placing: "Overall champion" }] : []),
        ...trackWinners.map((w) => ({ project: w.projectName, track: w.track, placing: "Track winner" })),
      ],
      otherEvents: recaps.filter((r) => r !== found).map((r) => ({ event: r.cohort, eventName: r.recap.event.name })),
    }
  },
})
