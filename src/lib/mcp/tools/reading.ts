import type { BlogSummary, GuideView } from "@/lib/data"
import { page } from "./shared"

export const articleSummary = (post: BlogSummary) => ({
  kind: "article" as const,
  slug: post.slug,
  title: post.title,
  summary: post.excerpt,
  date: post.date,
  readingMinutes: post.readingTime,
  page: page(`/blog/${post.slug}`),
})

export const guideSummary = (guide: GuideView) => ({
  kind: "guide" as const,
  slug: guide.slug,
  title: guide.title,
  summary: guide.summary,
  date: guide.publishedAt.slice(0, 10),
  readingMinutes: null,
  page: page(`/resources/guides/${guide.slug}`),
})
