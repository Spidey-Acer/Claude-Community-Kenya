/**
 * The figures for the Programme and Content list pages' bands, counted in the
 * database. Each read needs the same `view` permission as its list, and
 * returns null without it.
 */
import { countHiddenSitePhotos } from "@/lib/hidden-photos"
import { decodeStored } from "@/lib/input-sanitization"
import { prisma } from "@/lib/prisma"
import type { AdminResource } from "@/lib/rbac"
import { monthlyTotals } from "./instruments/math"
import type { Can } from "./nav"

/** `read` runs only for a role that may view the resource. */
async function seen<T>(can: Can, resource: AdminResource, read: () => Promise<T>): Promise<T | null> {
  return can(resource, "view") ? read() : null
}

/** Rows per month over the last twelve, empty months included. */
const perMonth = (rows: { month: string; n: number }[], now: Date) => monthlyTotals(rows, now).map((m) => ({ label: m.label, value: m.added }))

const HELD = { status: { not: "CANCELLED" as const } }

export const eventsByCity = (can: Can) =>
  seen(can, "events", async () =>
    decodeStored(await prisma.event.groupBy({ by: ["city"], where: HELD, _count: { _all: true } })).map((r) => ({ key: r.city, n: r._count._all })))

export const eventsByKind = (can: Can) =>
  seen(can, "events", async () =>
    (await prisma.event.groupBy({ by: ["type"], where: HELD, _count: { _all: true } })).map((r) => ({ key: r.type as string, n: r._count._all })))

export const contributionsByEvent = (can: Can) =>
  seen(can, "conversations", async () =>
    (await prisma.eventContribution.groupBy({ by: ["eventId"], _count: { _all: true } })).map((r) => ({ key: r.eventId, n: r._count._all })))

/** Questions not yet moderated, per question session: the event's title and a count. */
export const questionsWaiting = (can: Can) =>
  seen(can, "conversations", async () =>
    decodeStored(
      await prisma.eventQuestionSession.findMany({
        where: { questions: { some: { status: "PENDING" } } },
        select: { eventId: true, event: { select: { title: true } }, _count: { select: { questions: { where: { status: "PENDING" } } } } },
      }),
    ).map((s) => ({ key: s.eventId, title: s.event.title, n: s._count.questions })))

/** `key` is the event id, or "" for photos without an event. */
export const photosByEvent = (can: Can) =>
  seen(can, "photos", async () =>
    (await prisma.meetupPhoto.groupBy({ by: ["eventId"], _count: { _all: true } })).map((r) => ({ key: r.eventId ?? "", n: r._count._all })))

/** The site's own photos that are hidden, out of all of them. */
export const hiddenSitePhotos = (can: Can) => seen(can, "photos", countHiddenSitePhotos)

export const postsByMonth = (can: Can, now: Date) =>
  seen(can, "blog", async () =>
    perMonth(await prisma.$queryRaw<{ month: string; n: number }[]>`SELECT to_char("publishedAt" + interval '3 hours', 'YYYY-MM') AS month, count(*)::int AS n FROM blog_posts WHERE status = 'PUBLISHED' AND "publishedAt" IS NOT NULL GROUP BY 1`, now))

export const postsByStatus = (can: Can) =>
  seen(can, "blog", async () =>
    (await prisma.blogPost.groupBy({ by: ["status"], _count: { _all: true } })).map((r) => ({ key: r.status as string, n: r._count._all })))

export const guidesByState = (can: Can) =>
  seen(can, "guides", async () => {
    // Counting a column counts its filled rows: the published ones.
    const { _count } = await prisma.guide.aggregate({ _count: { _all: true, publishedAt: true } })
    return { published: _count.publishedAt, drafts: _count._all - _count.publishedAt }
  })

export const guidesByMonth = (can: Can, now: Date) =>
  seen(can, "guides", async () =>
    perMonth(await prisma.$queryRaw<{ month: string; n: number }[]>`SELECT to_char("publishedAt" + interval '3 hours', 'YYYY-MM') AS month, count(*)::int AS n FROM guides WHERE "publishedAt" IS NOT NULL GROUP BY 1`, now))

export const communityByStatus = (can: Can) =>
  seen(can, "community", async () =>
    (await prisma.communitySubmission.groupBy({ by: ["status"], _count: { _all: true } })).map((r) => ({ key: r.status as string, n: r._count._all })))

export const communityByMonth = (can: Can, now: Date) =>
  seen(can, "community", async () =>
    perMonth(await prisma.$queryRaw<{ month: string; n: number }[]>`SELECT to_char("createdAt" + interval '3 hours', 'YYYY-MM') AS month, count(*)::int AS n FROM community_submissions GROUP BY 1`, now))

export const reactionsByEmoji = (can: Can) =>
  seen(can, "community", async () =>
    (await prisma.showcaseReaction.groupBy({ by: ["emoji"], _count: { _all: true } })).map((r) => ({ key: r.emoji, n: r._count._all })))
