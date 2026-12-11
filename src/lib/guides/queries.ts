import { prisma } from "@/lib/prisma"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import type { Guide as PrismaGuide } from "@/generated/prisma/client"

export interface GuideView {
  slug: string
  title: string
  summary: string
  audience: string
  fileUrl: string
  fileSize: number
  pageCount: number | null
  coverUrl: string | null
  eventSlug: string | null
  publishedAt: string
}

function mapPrismaGuide(g: PrismaGuide): GuideView {
  return {
    slug: g.slug,
    title: decodeHtmlEntities(g.title),
    summary: decodeHtmlEntities(g.summary),
    audience: g.audience,
    fileUrl: g.fileUrl,
    fileSize: g.fileSize,
    pageCount: g.pageCount,
    coverUrl: g.coverUrl,
    eventSlug: g.eventSlug,
    publishedAt: g.publishedAt!.toISOString(),
  }
}

export async function getPublishedGuides(): Promise<GuideView[]> {
  const rows = await prisma.guide.findMany({
    where: { publishedAt: { not: null } },
    orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
  })
  return rows.map(mapPrismaGuide)
}

export async function getGuideBySlug(slug: string): Promise<GuideView | null> {
  const row = await prisma.guide.findFirst({ where: { slug, publishedAt: { not: null } } })
  return row ? mapPrismaGuide(row) : null
}

export async function getPublishedGuideSlugs(): Promise<string[]> {
  const rows = await prisma.guide.findMany({
    where: { publishedAt: { not: null } },
    select: { slug: true },
  })
  return rows.map((r) => r.slug)
}
