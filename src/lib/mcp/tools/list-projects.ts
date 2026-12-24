import { z } from "zod"
import { showcaseProjects } from "./projects"
import { defineTool, limitInput } from "./shared"

export const listProjects = defineTool({
  name: "list_projects",
  title: "List member projects",
  description: "Use to see what members have built and shared on the showcase.",
  schema: z.strictObject({ limit: limitInput(50).default(20) }),
  async run({ limit }) {
    return { projects: await showcaseProjects(limit) }
  },
})
