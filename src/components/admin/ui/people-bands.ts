/**
 * The figures of the People and System bands: grouped counts, all side by side,
 * each instrument failing alone. `null` means the role may not see the list.
 */
import { Prisma } from "@/generated/prisma/client"
import { decodeStored } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import { hasPermission, type UserRole } from "@/lib/rbac"
import type { Session } from "next-auth"
import type { Can } from "./nav"
import { settle } from "./settle"

const DAY = 86_400_000

export type Ages = [number, number, number]
export type ReviewKind = "applications" | "speakers" | "demos" | "ideas" | "volunteers"
export type InboxKind = "contact" | "reports"

// Table names and conditions are fixed words from this file, never input.
const table = (name: string) => Prisma.raw(name)
const REVIEW_OPEN = Prisma.raw("status IN ('PENDING', 'UNDER_REVIEW')")
const INBOX = {
  contact: { from: "contact_messages", open: Prisma.raw("status IN ('UNREAD', 'READ')") },
  reports: { from: "content_reports", open: Prisma.raw("status = 'OPEN'") },
}

/** The permission check of the signed-in role, as the menu uses it. */
export function canFor(session: Session | null): Can {
  const role = (session?.user as { role?: string } | undefined)?.role as UserRole
  return (resource, action) => hasPermission(role, resource, action)
}

/** Under 1 week, 1 to 3 weeks, over 3 weeks: the same cuts as `ageCounts`. */
async function ages(from: string, open: Prisma.Sql, now: Date): Promise<Ages> {
  const week = new Date(now.getTime() - 7 * DAY)
  const three = new Date(now.getTime() - 21 * DAY)
  const [row] = await prisma.$queryRaw<{ young: number; mid: number; old: number }[]>`SELECT
    count(*) FILTER (WHERE "createdAt" > ${week})::int AS young,
    count(*) FILTER (WHERE "createdAt" <= ${week} AND "createdAt" > ${three})::int AS mid,
    count(*) FILTER (WHERE "createdAt" <= ${three})::int AS old
    FROM ${table(from)} WHERE ${open}`
  return [row?.young ?? 0, row?.mid ?? 0, row?.old ?? 0]
}

const byMonth = (from: string) =>
  prisma.$queryRaw<{ month: string; n: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM') AS month, count(*)::int AS n FROM ${table(from)} GROUP BY 1`

const byWeek = (from: string) =>
  prisma.$queryRaw<{ day: string; n: number }[]>`SELECT to_char(date_trunc('week', "createdAt" + interval '3 hours'), 'YYYY-MM-DD') AS day, count(*)::int AS n FROM ${table(from)} GROUP BY 1`

const count = { _all: true } as const

const REVIEW = {
  applications: { from: "join_applications", statuses: () => prisma.joinApplication.groupBy({ by: ["status"], _count: count }) },
  speakers: { from: "speaker_applications", statuses: () => prisma.speakerApplication.groupBy({ by: ["status"], _count: count }) },
  demos: { from: "demo_requests", statuses: () => prisma.demoRequest.groupBy({ by: ["status"], _count: count }) },
  ideas: { from: "idea_submissions", statuses: () => prisma.ideaSubmission.groupBy({ by: ["status"], _count: count }) },
  volunteers: { from: "volunteer_applications", statuses: () => prisma.volunteerApplication.groupBy({ by: ["status"], _count: count }) },
}

export async function reviewBand(kind: ReviewKind, can: Can, now: Date) {
  if (!can(kind, "view")) return null
  const { from, statuses } = REVIEW[kind]
  const [open, months, stages] = await Promise.all([
    settle(ages(from, REVIEW_OPEN, now)),
    settle(byMonth(from)),
    settle((async () => Object.fromEntries((await statuses()).map((r) => [r.status, r._count._all])))()),
  ])
  return { ages: open, months, stages }
}

export async function inboxBand(kind: InboxKind, can: Can, now: Date) {
  if (!can(kind, "view")) return null
  const { from, open } = INBOX[kind]
  const [waiting, weeks] = await Promise.all([settle(ages(from, open, now)), settle(byWeek(from))])
  return { ages: waiting, weeks }
}

export async function teamBand(can: Can) {
  if (!can("team", "view")) return null
  return {
    roles: await settle(
      (async () =>
        decodeStored((await prisma.teamMember.groupBy({ by: ["role"], _count: count })).map((r) => ({ label: r.role, value: r._count._all }))))(),
    ),
  }
}

export async function accountsBand(can: Can) {
  if (!can("users", "view")) return null
  const [roles, months] = await Promise.all([
    settle((async () => (await prisma.user.groupBy({ by: ["role"], _count: count })).map((r) => ({ role: r.role as string, n: r._count._all })))()),
    settle(byMonth("users")),
  ])
  return { roles, months }
}
