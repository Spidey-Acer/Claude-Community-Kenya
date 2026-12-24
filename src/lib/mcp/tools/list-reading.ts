import { z } from "zod"
import { readArticles, readGuides } from "./readers"
import { articleSummary, guideSummary } from "./reading"
import { defineTool, limitInput } from "./shared"

export const listReading = defineTool({
  name: "list_reading",
  title: "List articles and guides",
  description: "Use to see the community's published articles and guides, newest first.",
  schema: z.strictObject({
    kind: z.enum(["article", "guide"]).optional(),
    limit: limitInput(50).default(20),
  }),
  async run({ kind, limit }) {
    const articles = kind === "guide" ? [] : (await readArticles()).map(articleSummary)
    const guides = kind === "article" ? [] : (await readGuides()).map(guideSummary)
    const items = [...articles, ...guides].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit)
    return { items }
  },
})
