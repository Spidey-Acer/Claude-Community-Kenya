import { z } from "zod"
import { getBlogPostBySlug, getGuideBySlug } from "@/lib/data"
import { articleSummary, guideSummary } from "./reading"
import { clean, defineTool, slugInput, ToolError } from "./shared"

const MAX_TEXT = 20_000

export const getReading = defineTool({
  name: "get_reading",
  title: "Read an article or guide",
  description: "Use to read one article's full text, or one guide's details, given its kind and slug.",
  schema: z.strictObject({ kind: z.enum(["article", "guide"]), slug: slugInput }),
  async run({ kind, slug }) {
    const missing = new ToolError(`No ${kind} has that slug. Call list_reading to see the slugs.`)
    if (kind === "guide") {
      const guide = await getGuideBySlug(slug)
      if (!guide) throw missing
      const item = guideSummary(guide)
      return { ...item, text: `This guide is a PDF. Read it from ${item.page}` }
    }
    const post = await getBlogPostBySlug(slug)
    if (!post) throw missing
    const item = articleSummary(post)
    // Clean before cutting, so a cut can never leave half an address behind.
    const text = clean(post.content)
    return {
      ...item,
      text:
        text.length > MAX_TEXT
          ? `${text.slice(0, MAX_TEXT)}\n[Cut at 20,000 characters. Read the rest at ${item.page}]`
          : text,
    }
  },
})
