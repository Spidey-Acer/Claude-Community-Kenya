import { z } from "zod"
import { getResourceCategories, getResourcesByCategory, resources, type Resource } from "@/data/resources"
import { defineTool, limitInput, ToolError } from "./shared"

export const resourceItem = (resource: Resource) => ({
  title: resource.title,
  about: resource.description ?? "",
  link: resource.url,
  category: resource.category,
})

export const listResources = defineTool({
  name: "list_resources",
  title: "List learning resources",
  description: "Use to find links for learning Claude, such as documentation and courses, by category.",
  schema: z.strictObject({
    category: z.string().trim().min(1).max(100).optional(),
    limit: limitInput(100).default(50),
  }),
  async run({ category, limit }) {
    const categories = getResourceCategories()
    if (category && !categories.includes(category)) {
      throw new ToolError(`No such category. Use one of: ${categories.join("; ")}.`)
    }
    const found = category ? getResourcesByCategory(category) : resources
    return { categories, resources: found.slice(0, limit).map(resourceItem) }
  },
})
