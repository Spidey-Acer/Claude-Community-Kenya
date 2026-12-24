import { z } from "zod"
import { GET as statsRoute } from "@/app/api/stats/route"
import { defineTool } from "./shared"

const stats = z.object({
  success: z.literal(true),
  data: z.object({
    discordMembers: z.number(),
    whatsappMembers: z.number(),
    linkedinMembers: z.number(),
    totalMembers: z.number(),
    eventsHeld: z.number(),
    citiesActive: z.array(z.string()),
    resourceCount: z.number(),
  }),
})

export const communityStats = defineTool({
  name: "community_stats",
  title: "Community figures",
  description: "Use for follower counts per channel, events held and cities.",
  schema: z.strictObject({}),
  async run() {
    // The site's own answer, so the two can never disagree. A failure does not parse.
    const { data } = stats.parse(await (await statsRoute()).json())
    return {
      discordMembers: data.discordMembers,
      whatsappMembers: data.whatsappMembers,
      linkedinMembers: data.linkedinMembers,
      totalAcrossChannels: data.totalMembers,
      eventsHeld: data.eventsHeld,
      citiesActive: data.citiesActive,
      resourceCount: data.resourceCount,
      note: "The total adds up followers across channels, so one person can be counted more than once; it is not a count of members.",
    }
  },
})
