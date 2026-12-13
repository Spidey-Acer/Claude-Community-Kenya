import { prisma } from "@/lib/prisma"
import { FEED_PAGE_SIZE } from "@/lib/constants"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import type {
  CommunitySubmission as PrismaCommunitySubmission,
  CommunityComment as PrismaCommunityComment,
} from "@/generated/prisma/client"

export interface CommunitySubmissionView {
  id: string
  slug: string
  type: "MCP" | "PROMPT" | "WORKFLOW" | "TOOL"
  title: string
  shortDescription: string
  fullDescription: string
  url?: string
  repoUrl?: string
  installInstructions?: string
  tags: string[]
  submitterName?: string
  upvoteCount: number
  commentCount: number
  createdAt: string
}

export interface CommunityCommentView {
  id: string
  authorName: string
  content: string
  createdAt: string
}

function mapPrismaCommunitySubmission(
  s: PrismaCommunitySubmission & { _count?: { comments: number } }
): CommunitySubmissionView {
  return {
    id: s.id,
    slug: s.slug,
    type: s.type as CommunitySubmissionView["type"],
    title: decodeHtmlEntities(s.title),
    shortDescription: decodeHtmlEntities(s.shortDescription),
    fullDescription: decodeHtmlEntities(s.fullDescription),
    url: s.url ?? undefined,
    repoUrl: s.repoUrl ?? undefined,
    installInstructions: s.installInstructions ? decodeHtmlEntities(s.installInstructions) : undefined,
    tags: ((s.tags as string[]) ?? []).map(decodeHtmlEntities),
    submitterName: s.submitterName ? decodeHtmlEntities(s.submitterName) : undefined,
    upvoteCount: s.upvoteCount,
    commentCount: s._count?.comments ?? 0,
    createdAt: s.createdAt.toISOString(),
  }
}

function mapPrismaCommunityComment(c: PrismaCommunityComment): CommunityCommentView {
  return {
    id: c.id,
    authorName: c.authorName ? decodeHtmlEntities(c.authorName) : "Anonymous",
    content: decodeHtmlEntities(c.content),
    createdAt: c.createdAt.toISOString(),
  }
}

export async function getCommunitySubmissions(opts?: {
  type?: string
  sort?: "recent" | "popular"
  page?: number
  limit?: number
}): Promise<{ items: CommunitySubmissionView[]; total: number }> {
  const page = opts?.page ?? 1
  const limit = opts?.limit ?? FEED_PAGE_SIZE
  const skip = (page - 1) * limit

  const requestedType =
    opts?.type && opts.type !== "SHOWCASE"
      ? (opts.type as PrismaCommunitySubmission["type"])
      : undefined
  const where = {
    status: "APPROVED" as const,
    type: requestedType ?? { not: "SHOWCASE" as const },
  }

  const orderBy = opts?.sort === "popular"
    ? { upvoteCount: "desc" as const }
    : { createdAt: "desc" as const }

  const [rows, total] = await Promise.all([
    prisma.communitySubmission.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: { _count: { select: { comments: { where: { status: "APPROVED" } } } } },
    }),
    prisma.communitySubmission.count({ where }),
  ])

  return { items: rows.map(mapPrismaCommunitySubmission), total }
}

export async function getCommunitySubmissionBySlug(
  slug: string
): Promise<CommunitySubmissionView | null> {
  const row = await prisma.communitySubmission.findUnique({
    where: { slug },
    include: { _count: { select: { comments: { where: { status: "APPROVED" } } } } },
  })
  if (!row || row.status !== "APPROVED" || row.type === "SHOWCASE") return null
  return mapPrismaCommunitySubmission(row)
}

// ─── Admin Queries ─────────────────────────────────────────────────────────

export async function getAdminCommunitySubmissions(type?: string) {
  return Promise.all([
    prisma.communitySubmission.findMany({
      where: type ? { type: type as PrismaCommunitySubmission["type"] } : undefined,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { comments: true } }, event: { select: { title: true } } },
    }),
    prisma.communitySubmission.count({ where: { status: "PENDING" } }),
  ] as const)
}

export async function getCommunityCommentsBySlug(
  slug: string
): Promise<CommunityCommentView[]> {
  const submission = await prisma.communitySubmission.findUnique({
    where: { slug },
    select: { id: true, status: true },
  })
  if (!submission || submission.status !== "APPROVED") return []

  const comments = await prisma.communityComment.findMany({
    where: { submissionId: submission.id, status: "APPROVED" },
    orderBy: { createdAt: "asc" },
  })
  return comments.map(mapPrismaCommunityComment)
}
