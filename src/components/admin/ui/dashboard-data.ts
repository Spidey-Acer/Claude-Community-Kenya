import { prisma } from "@/lib/prisma"
import type { AdminResource } from "@/lib/rbac"
import { age, heat } from "./dashboard-format"
import { monthlyTotals, nextEvent } from "./instruments/math"
import type { Can } from "./nav"
import { oldestNewPartners } from "./partners-waiting"
import { decodeStored } from "@/lib/input-sanitization"

const LOG_ROWS = 8
const LABS = 12
const DAY = 86_400_000
export const PULSE_WEEKS = 26
const oldest = { createdAt: "asc" as const }

export interface Waiting {
  id: string
  kind: string
  title: string
  detail: string
  href: string
  since: Date
}

/** Everything waiting on someone, oldest first. A role only reads what it may view. */
export async function getWaiting(can: Can, now: Date) {
  const source = async (resource: AdminResource, read: () => Promise<Waiting[]>) => (can(resource, "view") ? read() : [])

  const lists = await Promise.all([
    source("applications", async () =>
      (await prisma.joinApplication.findMany({ where: { status: "PENDING" }, orderBy: oldest, select: { id: true, name: true, email: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Join application", title: r.name, detail: r.email, href: `/admin/applications/${r.id}`, since: r.createdAt,
      }))),
    source("speakers", async () =>
      (await prisma.speakerApplication.findMany({ where: { status: "PENDING" }, orderBy: oldest, select: { id: true, name: true, topic: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Speaker", title: r.name, detail: r.topic, href: `/admin/speakers/${r.id}`, since: r.createdAt,
      }))),
    source("demos", async () =>
      (await prisma.demoRequest.findMany({ where: { status: "PENDING" }, orderBy: oldest, select: { id: true, projectTitle: true, name: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Demo", title: r.projectTitle, detail: r.name, href: `/admin/demos/${r.id}`, since: r.createdAt,
      }))),
    source("ideas", async () =>
      (await prisma.ideaSubmission.findMany({ where: { status: "PENDING" }, orderBy: oldest, select: { id: true, title: true, contactName: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Idea", title: r.title, detail: r.contactName, href: `/admin/ideas/${r.id}`, since: r.createdAt,
      }))),
    source("volunteers", async () =>
      (await prisma.volunteerApplication.findMany({ where: { status: "PENDING" }, orderBy: oldest, select: { id: true, name: true, role: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Volunteer", title: r.name, detail: r.role.replace(/_/g, " ").toLowerCase(), href: `/admin/volunteers/${r.id}`, since: r.createdAt,
      }))),
    source("contact", async () =>
      (await prisma.contactMessage.findMany({ where: { status: "UNREAD" }, orderBy: oldest, select: { id: true, subject: true, name: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Message", title: r.subject, detail: r.name, href: "/admin/contact", since: r.createdAt,
      }))),
    source("reports", async () =>
      (await prisma.contentReport.findMany({ where: { status: "OPEN" }, orderBy: oldest, select: { id: true, targetType: true, reason: true, createdAt: true } })).map((r) => ({
        id: r.id, kind: "Report", title: `Reported ${r.targetType.replace(/_/g, " ").toLowerCase()}`, detail: r.reason.replace(/_/g, " ").toLowerCase(), href: "/admin/reports", since: r.createdAt,
      }))),
    source("partners", async () =>
      (await oldestNewPartners(can)).map((r) => ({
        id: r.id, kind: "Lab partner", title: r.orgName, detail: r.contactName, href: `/admin/partners/${r.id}`, since: r.createdAt,
      }))),
  ])

  return decodeStored(lists.flat())
    .sort((a, b) => a.since.getTime() - b.since.getTime())
    .map((item) => ({ ...item, age: age(item.since, now), heat: heat(item.since, now) }))
}

/** A year and a week back: enough for the dial's calendar year or its rolling twelve months. */
const SEASON_BACK = 372 * DAY

/** The dial's events, and the first of them that has not ended. */
export async function getSeason(can: Can, now: Date) {
  if (!can("events", "view")) return null
  const events = decodeStored(
    await prisma.event.findMany({
      where: { date: { gte: new Date(now.getTime() - SEASON_BACK) } },
      orderBy: { date: "asc" },
      select: {
        id: true, title: true, city: true, venue: true, date: true, time: true, status: true, capacity: true,
        _count: { select: { guests: true, impactLabCohorts: true } },
      },
    }),
  )
  return { events, next: nextEvent(events, now) }
}

/** Members and subscribers need the accounts permission; posts and reactions the community one. */
export async function getCommunity(can: Can, now: Date) {
  const accounts = can("users", "view")
  const community = can("community", "view")
  const [months, newsletter, posts, reactions] = await Promise.all([
    accounts
      ? prisma.$queryRaw<{ month: string; n: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM') AS month, count(*)::int AS n FROM users WHERE role = 'MEMBER' GROUP BY 1`
      : null,
    accounts ? prisma.newsletterSubscriber.count() : null,
    community ? prisma.communitySubmission.count({ where: { status: "APPROVED" } }) : null,
    community ? prisma.showcaseReaction.count() : null,
  ])
  return { members: months && monthlyTotals(months, now), newsletter, posts, reactions }
}

/** One row per lab: registered, checked in, projects handed in. Counted in the database. */
export async function getLabs(can: Can) {
  if (!can("impact-lab", "view")) return null
  const [labs, people, projects] = await Promise.all([
    prisma.impactLabEvent.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { createdAt: "desc" }, select: { cohort: true, name: true, status: true } }),
    // `_count` of a column counts its filled rows: those who checked in.
    prisma.impactLabParticipant.groupBy({ by: ["cohort"], _count: { _all: true, checkedInAt: true } }),
    prisma.impactLabSubmission.groupBy({ by: ["cohort"], _count: { _all: true } }),
  ])
  const rows = decodeStored(labs).map((lab) => {
    const found = people.find((p) => p.cohort === lab.cohort)
    return {
      ...lab,
      registered: found?._count._all ?? 0,
      checkedIn: found?._count.checkedInAt ?? 0,
      projects: projects.find((p) => p.cohort === lab.cohort)?._count._all ?? 0,
    }
  })
  // A draft nobody has registered for yet is not worth a row.
  return rows.filter((lab) => lab.status !== "DRAFT" || lab.registered > 0).slice(0, LABS)
}

/** Admin changes per Nairobi day over 26 weeks. Only for roles that may see the team's accounts. */
export async function getActivity(can: Can, now: Date) {
  if (!can("users", "view")) return null
  const since = new Date(now.getTime() - PULSE_WEEKS * 7 * DAY)
  return prisma.$queryRaw<{ day: string; n: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM-DD') AS day, count(*)::int AS n FROM audit_logs WHERE "createdAt" >= ${since} GROUP BY 1`
}

/** Admin names and what they changed. Only for roles that may see the team's accounts. */
export async function getLog(can: Can) {
  if (!can("users", "view")) return null
  return prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: LOG_ROWS,
    select: { id: true, createdAt: true, userName: true, action: true, entity: true },
  })
}
