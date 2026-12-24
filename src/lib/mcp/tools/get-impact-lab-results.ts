import { z } from "zod"
import { readRecaps } from "./readers"
import { defineTool, page, slugInput, ToolError } from "./shared"

export const getImpactLabResults = defineTool({
  name: "get_impact_lab_results",
  title: "Get Impact Lab results",
  description: "Use for the announced winners of a Claude Impact Lab; leave event out for the latest.",
  schema: z.strictObject({ event: slugInput.optional() }),
  async run({ event }) {
    const recaps = await readRecaps()
    const found = event ? recaps.find((r) => r.cohort === event) : recaps[0]
    if (!found) throw new ToolError("No published results for that event. Leave event out to get the latest.")
    const { champion, trackWinners } = found.recap
    const championTrack = trackWinners.find((w) => w.projectName === champion?.projectName)?.track ?? null
    return {
      event: found.cohort,
      eventName: found.recap.event.name,
      page: page(`/impact-lab/${found.cohort}`),
      results: [
        ...(champion ? [{ project: champion.projectName, track: championTrack, placing: "Overall champion" }] : []),
        ...trackWinners.map((w) => ({ project: w.projectName, track: w.track, placing: "Track winner" })),
      ],
      otherEvents: recaps.filter((r) => r !== found).map((r) => ({ event: r.cohort, eventName: r.recap.event.name })),
    }
  },
})
