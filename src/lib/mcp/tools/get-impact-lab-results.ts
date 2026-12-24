import { z } from "zod"
import { formatForCohort } from "@/lib/impact-lab/event-format"
import { loadEventProjects } from "@/lib/impact-lab/event-projects"
import { listPublishedRecapCohorts } from "@/lib/impact-lab/public-recap-store"
import { defineTool, page, slugInput, ToolError } from "./shared"

export const getImpactLabResults = defineTool({
  name: "get_impact_lab_results",
  title: "Get Impact Lab results",
  description: "Use for the published projects, tracks and placings of a Claude Impact Lab; leave event out for the latest.",
  schema: z.strictObject({ event: slugInput.optional() }),
  async run({ event }) {
    // Private nights have no public projects, so they are not offered at all.
    const published = (await listPublishedRecapCohorts()).filter((c) => !formatForCohort(c.cohort).privateEntries)
    for (const recap of published) {
      if (event && recap.cohort !== event) continue
      const projects = await loadEventProjects(recap.cohort)
      if (!projects) continue
      return {
        event: recap.cohort,
        eventName: recap.eventName,
        page: page(`/impact-lab/${recap.cohort}`),
        results: projects.map((p) => ({ project: p.name, track: p.track, placing: p.honour })),
        otherEvents: published.filter((c) => c.cohort !== recap.cohort).map((c) => ({ event: c.cohort, eventName: c.eventName })),
      }
    }
    throw new ToolError("No published results for that event. Leave event out to get the latest.")
  },
})
