import { prisma } from "@/lib/prisma"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import type { BlogPost as PrismaBlogPost } from "@/generated/prisma/client"

export interface BlogPostView {
  slug: string
  title: string
  date: string
  excerpt: string
  content: string
  author: string
  tags: string[]
  readingTime: number
  featured: boolean
  status: string
  views: number
  audiences: string[]
  intents: string[]
}

function mapPrismaBlog(p: PrismaBlogPost): BlogPostView {
  return {
    slug: p.slug,
    title: decodeHtmlEntities(p.title),
    date: p.publishedAt?.toISOString().split("T")[0] ?? "",
    excerpt: decodeHtmlEntities(p.excerpt),
    content: decodeHtmlEntities(p.content),
    author: decodeHtmlEntities(p.author),
    tags: ((p.tags as string[]) ?? []).map(decodeHtmlEntities),
    readingTime: p.readingTime ?? 5,
    featured: p.featured,
    status: p.status,
    views: p.views,
    audiences: (p.audiences as string[]) ?? [],
    intents: (p.intents as string[]) ?? [],
  }
}

export async function getBlogPosts(): Promise<BlogPostView[]> {
  const rows = await prisma.blogPost.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
  })
  return rows.map(mapPrismaBlog)
}

export async function getBlogPostBySlug(slug: string): Promise<BlogPostView | null> {
  const row = await prisma.blogPost.findFirst({ where: { slug, status: "PUBLISHED" } })
  if (!row) return null
  prisma.blogPost.update({ where: { slug }, data: { views: { increment: 1 } } }).catch(() => {})
  return mapPrismaBlog(row)
}
