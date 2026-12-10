import { prisma } from "@/lib/prisma"
import { decodeHtmlEntities } from "@/lib/input-sanitization"
import { startOfTodayEAT } from "@/lib/event-dates"
import type { Event } from "@/lib/types"
import type {
  Event as PrismaEvent,
  DemoRequest as PrismaDemoRequest,
  Prisma,
} from "@/generated/prisma/client"

// ─── Event Mappers ──────────────────────────────────────────────────────────

const EVENT_STATUS_MAP: Record<string, Event["status"]> = {
  UPCOMING: "upcoming",
  REGISTRATION_OPEN: "registration-open",
  COMPLETED: "completed",
  SOLD_OUT: "sold-out",
  CANCELLED: "completed",
}

const EVENT_TYPE_MAP: Record<string, Event["type"]> = {
  MEETUP: "meetup",
  WORKSHOP: "workshop",
  CAREER_TALK: "career-talk",
  HACKATHON: "hackathon",
  CONFERENCE: "meetup",
  CONVERSATIONS: "conversations",
}

function mapPrismaEvent(e: PrismaEvent): Event {
  return {
    id: e.id,
    slug: e.slug,
    title: decodeHtmlEntities(e.title),
    date: e.date.toISOString().split("T")[0],
    time: e.time,
    venue: decodeHtmlEntities(e.venue),
    city: e.city,
    type: EVENT_TYPE_MAP[e.type] || "meetup",
    status: EVENT_STATUS_MAP[e.status] || "upcoming",
    description: decodeHtmlEntities(e.description),
    fullDescription: e.fullDescription ? decodeHtmlEntities(e.fullDescription) : undefined,
    agenda: (e.agenda as string[]) ?? undefined,
    registrationUrl: e.registrationUrl ?? undefined,
    lumaUrl: e.lumaUrl ?? undefined,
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

// ─── Demo Requests ──────────────────────────────────────────────────────────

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

// ─── Event Queries ──────────────────────────────────────────────────────────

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
function upcomingWhere(): Prisma.EventWhereInput {
  return {
    status: { in: ["UPCOMING", "REGISTRATION_OPEN"] },
    date: { gte: startOfTodayEAT() },
  }
}

export async function getUpcomingEvents(): Promise<Event[]> {
  const rows = await prisma.event.findMany({
    where: upcomingWhere(),
    orderBy: { date: "asc" },
  })
  return rows.map(mapPrismaEvent)
}

export async function getNextEvent(): Promise<Event | null> {
  const row = await prisma.event.findFirst({
    where: upcomingWhere(),
    orderBy: { date: "asc" },
  })
  return row ? mapPrismaEvent(row) : null
}

export async function getLatestPastEvent(): Promise<Event | null> {
  const row = await prisma.event.findFirst({
    where: { date: { lt: startOfTodayEAT() } },
    orderBy: { date: "desc" },
  })
  return row ? mapPrismaEvent(row) : null
}

// ─── Admin Queries ─────────────────────────────────────────────────────────

export async function getEventOptions() {
  return prisma.event.findMany({
    orderBy: { date: "desc" },
    select: { id: true, title: true },
  })
}

export async function getAdminEvents() {
  return prisma.event.findMany({ orderBy: { date: "desc" } })
}
