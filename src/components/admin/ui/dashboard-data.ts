import { eventDayEAT, eventEnd, startOfTodayEAT } from "@/lib/event-dates"
import { prisma } from "@/lib/prisma"
import type { AdminResource } from "@/lib/rbac"
import { age, heat, weeklyCounts } from "./dashboard-format"
import type { Can } from "./nav"
import { oldestNewPartners } from "./partners-waiting"
import { decodeStored } from "@/lib/input-sanitization"

const LOG_ROWS = 12
const WEEKS = 8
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

/** The first event that has not ended: one running past midnight stays until it does. */
export async function getNextEvent(now: Date) {
  const today = startOfTodayEAT()
  const soonest = await prisma.event.findMany({
    // Seven days back covers the longest run an event's time text can name.
    where: { date: { gte: new Date(today.getTime() - 7 * 86_400_000) }, status: { notIn: ["CANCELLED", "COMPLETED"] } },
    orderBy: { date: "asc" },
    include: { _count: { select: { guests: true, impactLabCohorts: true } } },
  })
  const event = soonest.find((e) => e.date >= today || (eventEnd(e.date, e.time)?.getTime() ?? 0) > now.getTime())
  if (!event) return null
  const days = Math.round((Date.parse(eventDayEAT(event.date)) - Date.parse(eventDayEAT(now))) / 86_400_000)
  return { ...decodeStored(event), days }
}

export async function getFigures(can: Can, now: Date) {
  const where = { createdAt: { gte: new Date(now.getTime() - WEEKS * 7 * 86_400_000) } }
  const select = { createdAt: true }
  const weeks = (rows: { createdAt: Date }[]) => weeklyCounts(rows.map((r) => r.createdAt), now, WEEKS)
  const figures = await Promise.all(
    [
      { resource: "applications" as const, label: "Join applications", href: "/admin/applications",
        read: () => Promise.all([prisma.joinApplication.count(), prisma.joinApplication.findMany({ where, select })]) },
      { resource: "speakers" as const, label: "Speakers", href: "/admin/speakers",
        read: () => Promise.all([prisma.speakerApplication.count(), prisma.speakerApplication.findMany({ where, select })]) },
      { resource: "contact" as const, label: "Messages", href: "/admin/contact", series: "wait" as const,
        read: () => Promise.all([prisma.contactMessage.count(), prisma.contactMessage.findMany({ where, select })]) },
      { resource: "events" as const, label: "Events", href: "/admin/events",
        read: () => Promise.all([prisma.event.count(), prisma.event.findMany({ where, select })]) },
    ]
      .filter((f) => can(f.resource, "view"))
      .map(async ({ label, href, read, ...rest }) => {
        const [value, rows] = await read()
        return { label, href, series: "series" in rest ? rest.series : undefined, value, weeks: weeks(rows), recent: rows.length }
      }),
  )
  return figures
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
