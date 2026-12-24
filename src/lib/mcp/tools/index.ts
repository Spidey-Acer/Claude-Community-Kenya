/** The ten tools, in their fixed order. */
import { z, ZodError } from "zod"
import { aboutCommunity } from "./about-community"
import { communityStats } from "./community-stats"
import { getEvent } from "./get-event"
import { getImpactLabResults } from "./get-impact-lab-results"
import { getReading } from "./get-reading"
import { listEvents } from "./list-events"
import { listProjects } from "./list-projects"
import { listReading } from "./list-reading"
import { listResources } from "./list-resources"
import { searchSite } from "./search-site"
import { clean, ToolError, type Tool } from "./shared"

const TOOLS: Tool[] = [
  searchSite,
  listEvents,
  getEvent,
  listReading,
  getReading,
  listResources,
  listProjects,
  getImpactLabResults,
  communityStats,
  aboutCommunity,
]

const ANNOTATIONS = { readOnlyHint: true, idempotentHint: true, openWorldHint: false }

export function listTools() {
  return TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: z.toJSONSchema(tool.schema, { io: "input" }),
    annotations: ANNOTATIONS,
  }))
}

const toolError = (text: string) => ({ content: [{ type: "text", text }], isError: true })

/** `null` for a tool that does not exist: the protocol layer answers that. */
export async function callTool(name: unknown, args: unknown) {
  const tool = TOOLS.find((t) => t.name === name)
  if (!tool) return null
  try {
    const data = clean(await tool.run(args ?? {}))
    return { content: [{ type: "text", text: JSON.stringify(data) }], structuredContent: data, isError: false }
  } catch (error) {
    if (error instanceof ToolError) return toolError(error.message)
    // A ZodError from parsing the input; anything else is ours and stays in the log.
    if (error instanceof ZodError && !tool.schema.safeParse(args ?? {}).success) {
      return toolError(`Check the arguments and try again. ${z.prettifyError(error)}`)
    }
    console.error(`[MCP] ${tool.name} failed:`, error)
    return toolError("The site could not read its data just now. Try again in a few minutes.")
  }
}
