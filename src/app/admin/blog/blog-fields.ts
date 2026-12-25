import type { Audience, Intent } from "@/lib/karibu/types"

export const BLOG_STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ARCHIVED", label: "Archived" },
]

export interface BlogRecord {
  id: string
  title: string
  excerpt: string
  coverImage: string | null
  content: string
  author: string
  tags: string[]
  status: string
  readingTime: number | null
  featured: boolean
  audiences: Audience[]
  intents: Intent[]
}

export function toForm(post?: BlogRecord) {
  return {
    title: post?.title ?? "",
    excerpt: post?.excerpt ?? "",
    coverImage: post?.coverImage ?? "",
    content: post?.content ?? "",
    author: post?.author ?? "",
    tags: post?.tags.join(", ") ?? "",
    status: post?.status ?? "DRAFT",
    readingTime: post?.readingTime?.toString() ?? "",
    featured: post?.featured ?? false,
    audiences: post?.audiences ?? [],
    intents: post?.intents ?? [],
  }
}
export type BlogValues = ReturnType<typeof toForm>

export const splitTags = (text: string) => Array.from(new Set(text.split(",").map((t) => t.trim()).filter(Boolean)))

export function validateBlog(v: BlogValues): Record<string, string> {
  const errors: Record<string, string> = {}
  if (v.title.trim().length < 3) errors.title = "Give the post a title of 3 characters or more."
  if (v.excerpt.trim().length < 10) errors.excerpt = "Write at least 10 characters."
  if (v.content.trim().length < 50) errors.content = "Write at least 50 characters."
  if (!v.author.trim()) errors.author = "Name the author."
  const tags = splitTags(v.tags)
  if (tags.length > 10 || tags.some((t) => t.length > 50)) errors.tags = "Up to 10 tags of 50 characters each."
  if (v.readingTime && !/^[1-9]\d*$/.test(v.readingTime)) errors.readingTime = "Use a whole number of minutes, 1 or more."
  return errors
}

/** The body for POST or, with `edit`, PATCH, where an emptied reading time is cleared. */
export function toBody(v: BlogValues, edit: boolean) {
  return {
    title: v.title,
    excerpt: v.excerpt,
    coverImage: v.coverImage.trim() || null,
    content: v.content,
    author: v.author,
    tags: splitTags(v.tags),
    status: v.status,
    featured: v.featured,
    audiences: v.audiences,
    intents: v.intents,
    readingTime: v.readingTime ? Number(v.readingTime) : edit ? null : undefined,
  }
}
