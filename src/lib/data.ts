/**
 * Data Access Layer — fetches from Prisma DB and maps to component-compatible types.
 * Falls back to static data if DB is unavailable (development without DB).
 */

import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { filterAlbumPhotos } from "@/lib/hidden-photos"
import { isBlogCover } from "@/lib/blog-cover"
import { loadHiddenPhotoSrcs } from "@/lib/hidden-photos"
import { FEED_PAGE_SIZE } from "@/lib/constants"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { publicUrl, variantKey } from "@/lib/gallery/r2"
import { COMING_UP_STATUSES, isEventDayOpen, isEventPast, MAX_DAYS_PAST_DATE, publicEventRegistration, startOfTodayEAT } from "@/lib/event-dates"
import type { Event } from "@/lib/types"
import type {
  Event as PrismaEvent,
  BlogPost as PrismaBlogPost,
  Guide as PrismaGuide,
  Project as PrismaProject,
  TeamMember as PrismaTeamMember,
  DemoRequest as PrismaDemoRequest,
  CommunitySubmission as PrismaCommunitySubmission,
  CommunityComment as PrismaCommunityComment,
  NewsletterIssue as PrismaNewsletterIssue,
  Prisma,
} from "@/generated/prisma/client"

// ─── Event Mappers ──────────────────────────────────────────────────────────

const EVENT_TYPE_MAP: Record<string, Event["type"]> = {
  MEETUP: "meetup",
  WORKSHOP: "workshop",
  CAREER_TALK: "career-talk",
  HACKATHON: "hackathon",
  CONFERENCE: "meetup", // fallback
  CONVERSATIONS: "conversations",
}

function mapPrismaEvent(e: PrismaEvent): Event {
  return {
    id: e.id,
    slug: e.slug,
    title: decodeHtmlEntities(e.title),
    ...publicEventRegistration(e),
    time: e.time,
    cardOpen: COMING_UP_STATUSES.some((status) => status === e.status) && isEventDayOpen(e.date, e.time),
    venue: decodeHtmlEntities(e.venue),
    city: e.city,
    type: EVENT_TYPE_MAP[e.type] || "meetup",
    description: decodeHtmlEntities(e.description),
    fullDescription: e.fullDescription ? decodeHtmlEntities(e.fullDescription) : undefined,
    agenda: (e.agenda as string[]) ?? undefined,
    host: e.host ? decodeHtmlEntities(e.host) : undefined,
    partnerOrg: e.partnerOrg ? decodeHtmlEntities(e.partnerOrg) : undefined,
    highlights: ((e.highlights as string[]) ?? undefined)?.map(decodeHtmlEntities),
    attendeeCount: e.attendeeCount ?? undefined,
    capacity: e.capacity ?? undefined,
    posterUrl: e.posterUrl ?? undefined,
    photosUrl: e.photosUrl ?? undefined,
    recordingUrl: e.recordingUrl ?? undefined,
    slidesUrl: e.slidesUrl ?? undefined,
    prizes: (e.prizes as string[]) ?? undefined,
    rules: (e.rules as string[]) ?? undefined,
    audiences: (e.audiences as string[]) ?? [],
    intents: (e.intents as string[]) ?? [],
    featured: e.featured,
  }
}

// ─── Demo Request Types ─────────────────────────────────────────────────────

export interface DemoRequestView {
  id: string
  eventId: string
  name: string
  email: string
  projectTitle: string
  description: string
  estimatedTime: string
  demoUrl?: string
  repoUrl?: string
  status: string
  displayOrder?: number
  reviewedBy?: string
  reviewNotes?: string
  reviewedAt?: string
  createdAt: string
}

function mapPrismaDemoRequest(d: PrismaDemoRequest): DemoRequestView {
  return {
    id: d.id,
    eventId: d.eventId,
    name: d.name,
    email: d.email,
    projectTitle: d.projectTitle,
    description: d.description,
    estimatedTime: d.estimatedTime,
    demoUrl: d.demoUrl ?? undefined,
    repoUrl: d.repoUrl ?? undefined,
    status: d.status,
    displayOrder: d.displayOrder ?? undefined,
    reviewedBy: d.reviewedBy ?? undefined,
    reviewNotes: d.reviewNotes ?? undefined,
    reviewedAt: d.reviewedAt?.toISOString() ?? undefined,
    createdAt: d.createdAt.toISOString(),
  }
}

export async function getApprovedDemosByEventId(
  eventId: string
): Promise<DemoRequestView[]> {
  const rows = await prisma.demoRequest.findMany({
    where: { eventId, status: "APPROVED" },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
  })
  return rows.map(mapPrismaDemoRequest)
}

// ─── Blog Post Types ────────────────────────────────────────────────────────

export interface BlogPostView {
  slug: string
  title: string
  coverImage?: string
  date: string
  excerpt: string
  content: string
  author: string
  tags: string[]
  readingTime: number
  featured: boolean
  status: string
  views: number
  /** Audience tags used by the recommendation engine. */
  audiences: string[]
  /** Intent tags used by the recommendation engine. */
  intents: string[]
}

export type BlogSummary = Pick<BlogPostView, "slug" | "title" | "coverImage" | "date" | "excerpt" | "tags" | "readingTime" | "featured">

const SUMMARY_SELECT = {
  slug: true, title: true, coverImage: true, publishedAt: true, excerpt: true, tags: true, readingTime: true, featured: true,
} satisfies Prisma.BlogPostSelect

type SummaryRow = Pick<PrismaBlogPost, keyof typeof SUMMARY_SELECT>

/** Static covers need the hide list; external covers do not. */
async function hiddenFor(rows: SummaryRow[]): Promise<ReadonlySet<string> | null> {
  return rows.some(p => p.coverImage?.startsWith("/")) ? await loadHiddenPhotoSrcs() : null
}

function mapBlogSummary(p: SummaryRow, hidden: ReadonlySet<string> | null): BlogSummary {
  const cover = p.coverImage
  // Case-insensitive: a case-insensitive host would serve "Photo.WEBP" for a hidden "photo.webp".
  const isHidden = (src: string) => [...(hidden ?? [])].some((h) => h.toLowerCase() === src.toLowerCase())
  const visible = cover && isBlogCover(cover) && (!cover.startsWith("/") || (hidden !== null && !isHidden(cover)))
  return {
    slug: p.slug,
    title: decodeHtmlEntities(p.title),
    coverImage: visible ? cover : undefined,
    date: p.publishedAt?.toISOString().split("T")[0] ?? "",
    excerpt: decodeHtmlEntities(p.excerpt),
    tags: ((p.tags as string[]) ?? []).map(decodeHtmlEntities),
    readingTime: p.readingTime ?? 5,
    featured: p.featured,
  }
}

function mapPrismaBlog(p: PrismaBlogPost, hidden: ReadonlySet<string> | null): BlogPostView {
  return {
    ...mapBlogSummary(p, hidden),
    content: decodeHtmlEntities(p.content),
    author: decodeHtmlEntities(p.author),
    status: p.status,
    views: p.views,
    audiences: (p.audiences as string[]) ?? [],
    intents: (p.intents as string[]) ?? [],
  }
}

// ─── Project Types ──────────────────────────────────────────────────────────

export interface ProjectView {
  id: string
  name: string
  builder: string
  description: string
  stack: string[]
  status: string
  demoUrl?: string
  repoUrl?: string
  featured: boolean
  potwAt?: string
}

function mapPrismaProject(p: PrismaProject): ProjectView {
  return {
    id: p.id,
    name: p.name,
    builder: p.builder,
    description: p.description,
    stack: (p.stack as string[]) ?? [],
    status: p.status ?? "in-development",
    demoUrl: p.demoUrl ?? undefined,
    repoUrl: p.repoUrl ?? undefined,
    featured: p.featured,
    potwAt: p.potwAt?.toISOString() ?? undefined,
  }
}

// ─── Team Member Types ──────────────────────────────────────────────────────

export interface TeamMemberView {
  slug?: string
  name: string
  role: string
  tagline?: string
  location?: string
  bio: string
  longBio?: string
  linkedIn?: string
  github?: string
  twitter?: string
  website?: string
  avatar?: string
  active: boolean
  featured: boolean
}

function mapPrismaTeamMember(t: PrismaTeamMember): TeamMemberView {
  return {
    slug: t.slug ?? undefined,
    name: t.name,
    role: t.role,
    tagline: t.tagline ?? undefined,
    location: t.location ?? undefined,
    bio: t.bio,
    longBio: t.longBio ?? undefined,
    linkedIn: t.linkedIn ?? undefined,
    github: t.github ?? undefined,
    twitter: t.twitter ?? undefined,
    website: t.website ?? undefined,
    avatar: t.avatar ?? undefined,
    active: t.active,
    featured: t.featured,
  }
}

// ─── Data Fetchers ──────────────────────────────────────────────────────────

export async function getEvents(): Promise<Event[]> {
  const rows = await prisma.event.findMany({ orderBy: { date: "desc" } })
  return rows.map(mapPrismaEvent)
}

export async function getEventBySlug(slug: string): Promise<Event | null> {
  const row = await prisma.event.findUnique({ where: { slug } })
  return row ? mapPrismaEvent(row) : null
}

// Status alone is not enough: it is set by hand in admin, so a finished event
// left as UPCOMING advertises itself forever. Date is the fact that cannot be
// forgotten to update.
// The query reaches back as far as an event can run past its date; each row's
// own end then decides.
export async function getUpcomingEvents(): Promise<Event[]> {
  const earliest = new Date(startOfTodayEAT().getTime() - MAX_DAYS_PAST_DATE * 24 * 60 * 60 * 1000)
  const rows = await prisma.event.findMany({
    where: { status: { in: [...COMING_UP_STATUSES] }, date: { gte: earliest } },
    orderBy: { date: "asc" },
  })
  return rows.filter((row) => !isEventPast(row.date, row.time)).map(mapPrismaEvent)
}

/** The soonest upcoming event alone, for the sitewide band, which names one. */
export async function getNextEvent(): Promise<Event | null> {
  const [next] = await getUpcomingEvents()
  return next ?? null
}

/**
 * The most recently completed event — powers the hero's "Last" chip and the
 * home "Next up / Last event" strip's fallback state when nothing is
 * scheduled. Same date-over-status reasoning as getUpcomingEvents: an event
 * left marked UPCOMING past its own date is still the most recent one that
 * actually happened.
 */
export async function getLatestPastEvent(): Promise<Event | null> {
  // A few rows, because the newest may still be running past midnight.
  const rows = await prisma.event.findMany({
    // Today's too: an event that ended this evening is the latest.
    where: { date: { lt: new Date(startOfTodayEAT().getTime() + 24 * 60 * 60 * 1000) } },
    orderBy: { date: "desc" },
    take: 5,
  })
  const row = rows.find((candidate) => isEventPast(candidate.date, candidate.time))
  return row ? mapPrismaEvent(row) : null
}

/** Listing, season and related cards never need to transfer article bodies. */
export async function getBlogPosts(options?: { excludeSlug?: string; limit: number }): Promise<BlogSummary[]> {
  const rows = await prisma.blogPost.findMany({
    select: SUMMARY_SELECT,
    where: { status: "PUBLISHED", ...(options?.excludeSlug && { slug: { not: options.excludeSlug } }) },
    orderBy: { publishedAt: "desc" },
    take: options?.limit,
  })
  const hidden = await hiddenFor(rows)
  return rows.map(p => mapBlogSummary(p, hidden))
}

// The page and metadata share one request-local read. Image previews also use
// this helper, so fetching a record must not change the readership counter.
export const getBlogPostBySlug = cache(async (slug: string): Promise<BlogPostView | null> => {
  const row = await prisma.blogPost.findFirst({ where: { slug, status: "PUBLISHED" } })
  if (!row) return null
  return mapPrismaBlog(row, await hiddenFor([row]))
})

export async function recordBlogView(slug: string): Promise<void> {
  await prisma.blogPost.update({
    where: { slug, status: "PUBLISHED" },
    data: { views: { increment: 1 } },
    select: { id: true },
  }).catch(() => console.warn("[blog] Could not record a view"))
}

// ─── Guide Types ────────────────────────────────────────────────────────────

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
    // Read path guarantees non-null: both queries below filter on
    // `publishedAt: { not: null }`.
    publishedAt: g.publishedAt!.toISOString(),
  }
}

/** Published guides for the /resources hub, ordered for display. */
export async function getPublishedGuides(): Promise<GuideView[]> {
  const rows = await prisma.guide.findMany({
    where: { publishedAt: { not: null } },
    orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
  })
  return rows.map(mapPrismaGuide)
}

export const getGuideBySlug = cache(async (slug: string): Promise<GuideView | null> => {
  // Public surface: an unpublished guide must 404, not render. Admin reads go
  // through the admin API routes, never this helper.
  const row = await prisma.guide.findFirst({ where: { slug, publishedAt: { not: null } } })
  return row ? mapPrismaGuide(row) : null
})


export async function getProjects(): Promise<ProjectView[]> {
  const rows = await prisma.project.findMany({
    where: { featured: true },
    orderBy: { createdAt: "desc" },
  })
  return rows.map(mapPrismaProject)
}

/**
 * Returns the most recent Project of the Week, or null if none has been set.
 * The current POTW is whichever project has the latest non-null `potwAt` date.
 */
export async function getProjectOfTheWeek(): Promise<ProjectView | null> {
  const row = await prisma.project.findFirst({
    where: { potwAt: { not: null } },
    orderBy: { potwAt: "desc" },
  })
  return row ? mapPrismaProject(row) : null
}

// ─── Gallery ────────────────────────────────────────────────────────────────

export interface PhotoView {
  id: string
  url: string
  thumbnailUrl: string | null
  alt: string | null
  caption: string | null
  photographer: string | null
  featured: boolean
  takenAt: Date | null
  event: { slug: string; title: string; date: Date; city: string } | null
  /**
   * True when this photo is served from R2 with pre-generated derivatives.
   * Those are already sized and encoded, so the grid passes `unoptimized` and
   * skips Vercel's image optimizer — no point paying to transform an image
   * twice, and R2 egress is free where the optimizer's is not.
   */
  fromR2: boolean
}

/**
 * Resolve a row's URLs at read time.
 *
 * Rows carrying a storageKey live in R2 and get their public URLs composed
 * from R2_PUBLIC_BASE_URL, so moving the CDN domain is an env change. Rows
 * without one are legacy Supabase uploads and keep their stored absolute URLs
 * — that null is the discriminator, which lets both storages coexist while the
 * backfill runs.
 */
/**
 * Resolve a photo row's servable URLs.
 *
 * R2-backed rows (storageKey set) compose the `full`/`thumb` URLs from the
 * key at read time; legacy Supabase rows keep their stored absolute URLs.
 * Exported so every reader — public gallery pages and the admin panel alike
 * — resolves the same way. Reading `photo.url`/`photo.thumbnailUrl` straight
 * off the Prisma row bypasses this and is empty for every R2 upload.
 */
export function resolvePhotoUrls(row: {
  storageKey: string | null
  url: string
  thumbnailUrl: string | null
}): { url: string; thumbnailUrl: string | null; fromR2: boolean } {
  if (!row.storageKey) {
    return { url: row.url, thumbnailUrl: row.thumbnailUrl, fromR2: false }
  }
  return {
    url: publicUrl(variantKey(row.storageKey, "full")),
    thumbnailUrl: publicUrl(variantKey(row.storageKey, "thumb")),
    fromR2: true,
  }
}

interface GetGalleryOptions {
  limit?: number
  eventSlug?: string
  featuredOnly?: boolean
}

/**
 * Fetches photos for the gallery aggregator.
 * Optionally filters by event slug or featured-only.
 */
export async function getGalleryPhotos(
  options: GetGalleryOptions = {},
): Promise<PhotoView[]> {
  const { limit, eventSlug, featuredOnly } = options
  const rows = await prisma.meetupPhoto.findMany({
    where: {
      ...(eventSlug ? { event: { slug: eventSlug } } : {}),
      ...(featuredOnly ? { featured: true } : {}),
    },
    include: {
      event: {
        select: { slug: true, title: true, date: true, city: true },
      },
    },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { takenAt: "desc" }, { createdAt: "desc" }],
    ...(limit ? { take: limit } : {}),
  })

  const visible = await filterAlbumPhotos(rows)
  return visible.map((p) => ({
    id: p.id,
    ...resolvePhotoUrls(p),
    alt: p.alt,
    caption: p.caption,
    photographer: p.photographer,
    featured: p.featured,
    takenAt: p.takenAt,
    event: p.event
      ? {
          slug: p.event.slug,
          title: p.event.title,
          date: p.event.date,
          city: p.event.city,
        }
      : null,
  }))
}

/**
 * Fetches all photos for a single event, ordered for the album view.
 */
export async function getEventPhotos(slug: string): Promise<PhotoView[]> {
  return getGalleryPhotos({ eventSlug: slug })
}

/**
 * Returns the list of events that currently have photos, so the gallery
 * page can render filter chips without an extra round-trip.
 */
export interface GalleryAlbum {
  slug: string
  title: string
  date: Date
  city: string
  count: number
  /** Cover shot: the album's featured photo if one is marked, else its first. */
  coverUrl: string | null
  coverFromR2: boolean
  bundleBytes: number | null
}

/**
 * Albums for the /gallery index — one card per event that has photos.
 *
 * Does the cover lookup in two queries rather than one per album, so adding
 * events does not add round-trips.
 */
export async function getGalleryAlbums(): Promise<GalleryAlbum[]> {
  const events = await prisma.event.findMany({
    where: { photos: { some: {} } },
    select: {
      id: true,
      slug: true,
      title: true,
      date: true,
      city: true,
      bundleBytes: true,
      _count: { select: { photos: true } },
    },
    orderBy: { date: "desc" },
  })
  if (events.length === 0) return []

  const covers = await prisma.meetupPhoto.findMany({
    where: { eventId: { in: events.map((e) => e.id) } },
    select: { eventId: true, storageKey: true, url: true, thumbnailUrl: true, featured: true },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { createdAt: "asc" }],
  })

  const coverByEvent = new Map<string, (typeof covers)[number]>()
  for (const c of await filterAlbumPhotos(covers)) {
    if (c.eventId && !coverByEvent.has(c.eventId)) coverByEvent.set(c.eventId, c)
  }

  return events.map((e) => {
    const cover = coverByEvent.get(e.id)
    const resolved = cover ? resolvePhotoUrls(cover) : null
    return {
      slug: e.slug,
      title: e.title,
      date: e.date,
      city: e.city,
      count: e._count.photos,
      coverUrl: resolved ? resolved.thumbnailUrl ?? resolved.url : null,
      coverFromR2: resolved?.fromR2 ?? false,
      bundleBytes: e.bundleBytes,
    }
  })
}

/** One album's event header, or null when the slug has no photos. */
export async function getAlbumEvent(slug: string): Promise<{
  slug: string
  title: string
  date: Date
  city: string
  venue: string
  bundleKey: string | null
  bundleBytes: number | null
} | null> {
  const event = await prisma.event.findUnique({
    where: { slug },
    select: {
      slug: true,
      title: true,
      date: true,
      city: true,
      venue: true,
      bundleKey: true,
      bundleBytes: true,
    },
  })
  return event
}

export async function getEventsWithPhotos(): Promise<
  Array<{ slug: string; title: string; date: Date; city: string; count: number }>
> {
  const groups = await prisma.meetupPhoto.groupBy({
    by: ["eventId"],
    _count: { _all: true },
    where: { eventId: { not: null } },
  })
  if (groups.length === 0) return []
  const eventIds = groups.map((g) => g.eventId!).filter(Boolean)
  const events = await prisma.event.findMany({
    where: { id: { in: eventIds } },
    select: { id: true, slug: true, title: true, date: true, city: true },
  })
  const countByEvent = new Map(groups.map((g) => [g.eventId!, g._count._all]))
  return events
    .map((e) => ({
      slug: e.slug,
      title: e.title,
      date: e.date,
      city: e.city,
      count: countByEvent.get(e.id) ?? 0,
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime())
}

export async function getTeamMembers(): Promise<TeamMemberView[]> {
  const rows = await prisma.teamMember.findMany({
    where: { active: true },
    orderBy: [{ featured: "desc" }, { order: "asc" }, { name: "asc" }],
  })
  return rows.map(mapPrismaTeamMember)
}

/**
 * Fetch a single active team member by slug for the /team/[slug] page.
 * Returns null if the slug is unknown or the member is inactive.
 */
export async function getTeamMemberBySlug(
  slug: string,
): Promise<TeamMemberView | null> {
  const row = await prisma.teamMember.findFirst({
    where: { slug, active: true },
  })
  return row ? mapPrismaTeamMember(row) : null
}

/**
 * All active slugs — used by /team/[slug] generateStaticParams + sitemap.
 */
export async function getTeamMemberSlugs(): Promise<string[]> {
  const rows = await prisma.teamMember.findMany({
    where: { active: true, slug: { not: null } },
    select: { slug: true },
  })
  return rows.map((r) => r.slug!).filter(Boolean)
}

export async function getDashboardStats() {
  const [eventCount, memberCount, projectCount] = await Promise.all([
    prisma.event.count(),
    prisma.joinApplication.count(),
    prisma.project.count(),
  ])
  const cities = await prisma.event.findMany({ select: { city: true }, distinct: ["city"] })
  return {
    events: eventCount,
    members: memberCount,
    projects: projectCount,
    cities: cities.length,
  }
}

// ─── Tools & Prompts Types ─────────────────────────────────────────────────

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
    // Safe because every query in this module excludes SHOWCASE — /community
    // renders only the four resource types and switches on this field. Showcase
    // posts share the table but are read through src/lib/showcase/queries.ts.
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

  // SHOWCASE shares this table but is a different surface with its own feed,
  // moderation rules and card component. Excluding it here rather than at every
  // call site means a showcase post can never leak into /community — including
  // via a hand-crafted `?type=SHOWCASE`, which is ignored rather than honoured.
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
  // SHOWCASE posts live in this table but belong to /showcase/[slug]; treating
  // them as missing here keeps /community/<slug> from serving a duplicate page
  // with a competing canonical. (getCommunityCommentsBySlug stays type-agnostic
  // — the showcase detail page reads its comments through it.)
  if (!row || row.status !== "APPROVED" || row.type === "SHOWCASE") return null
  return mapPrismaCommunitySubmission(row)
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

// ─── Newsletter Issues ─────────────────────────────────────────────────────

export interface NewsletterIssueView {
  id: string
  slug: string
  number: number
  title: string
  subject: string
  excerpt: string
  body: string
  publishedAt: string
}

function mapPrismaNewsletterIssue(n: PrismaNewsletterIssue): NewsletterIssueView {
  return {
    id: n.id,
    slug: n.slug,
    number: n.number,
    title: decodeHtmlEntities(n.title),
    subject: decodeHtmlEntities(n.subject),
    excerpt: decodeHtmlEntities(n.excerpt),
    body: decodeHtmlEntities(n.body),
    publishedAt: n.publishedAt.toISOString(),
  }
}

/**
 * Returns all published newsletter issues, newest first.
 */
export async function getNewsletterIssues(): Promise<NewsletterIssueView[]> {
  const rows = await prisma.newsletterIssue.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { publishedAt: "desc" },
  })
  return rows.map(mapPrismaNewsletterIssue)
}

/**
 * Returns a single published newsletter issue by slug.
 */
export async function getNewsletterIssueBySlug(
  slug: string
): Promise<NewsletterIssueView | null> {
  const row = await prisma.newsletterIssue.findUnique({ where: { slug } })
  if (!row || row.status !== "PUBLISHED") return null
  return mapPrismaNewsletterIssue(row)
}
