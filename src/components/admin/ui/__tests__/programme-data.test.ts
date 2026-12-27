import { beforeEach, describe, expect, it, vi } from "vitest"
import { hasPermission, type AdminResource, type UserRole } from "@/lib/rbac"
import type { Can } from "../nav"
import * as data from "../programme-data"

const db = vi.hoisted(() => ({ read: [] as string[], rows: {} as Record<string, unknown> }))

vi.mock("@/lib/prisma", () => {
  const answer = (model: string, fallback: unknown) => async () => (db.read.push(model), db.rows[model] ?? fallback)
  return {
    prisma: new Proxy({}, {
      get: (_t, model: string) =>
        // Raw reads are named by the table they select from.
        model === "$queryRaw"
          ? (sql: TemplateStringsArray) => answer(/FROM (\w+)/.exec(sql.join(" "))![1], [])()
          : {
              findMany: answer(model, []),
              groupBy: answer(model, []),
              aggregate: answer(model, { _count: { _all: 0, publishedAt: 0 } }),
            },
    }),
  }
})

const now = new Date("2026-12-27T09:00:00Z")
const READS: [string, AdminResource, string, (can: Can) => Promise<unknown>][] = [
  ["eventsByCity", "events", "event", data.eventsByCity],
  ["eventsByKind", "events", "event", data.eventsByKind],
  ["contributionsByEvent", "conversations", "eventContribution", data.contributionsByEvent],
  ["questionsWaiting", "conversations", "eventQuestionSession", data.questionsWaiting],
  ["photosByEvent", "photos", "meetupPhoto", data.photosByEvent],
  ["hiddenSitePhotos", "photos", "hiddenPhoto", data.hiddenSitePhotos],
  ["postsByMonth", "blog", "blog_posts", (can) => data.postsByMonth(can, now)],
  ["postsByStatus", "blog", "blogPost", data.postsByStatus],
  ["guidesByState", "guides", "guide", data.guidesByState],
  ["guidesByMonth", "guides", "guides", (can) => data.guidesByMonth(can, now)],
  ["communityByStatus", "community", "communitySubmission", data.communityByStatus],
  ["communityByMonth", "community", "community_submissions", (can) => data.communityByMonth(can, now)],
  ["reactionsByEmoji", "community", "showcaseReaction", data.reactionsByEmoji],
]

beforeEach(() => {
  db.read = []
  db.rows = {}
})

describe.each(READS)("%s", (_name, resource, table, read) => {
  it("reads nothing without the list's view permission", async () => {
    expect(await read((r) => r !== resource)).toBeNull()
    expect(db.read).toEqual([])
  })
  it("makes one database call with it", async () => {
    expect(await read((r) => r === resource)).not.toBeNull()
    expect(db.read).toEqual([table])
  })
  it.each(["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"] satisfies UserRole[])("follows %s", async (role) => {
    await read((r, a) => hasPermission(role, r, a))
    expect(db.read.length).toBe(hasPermission(role, resource, "view") ? 1 : 0)
  })
})

describe("the arithmetic", () => {
  const all: Can = () => true

  it("counts a month's own rows, not a running total", async () => {
    db.rows.blog_posts = [{ month: "2025-01", n: 9 }, { month: "2026-11", n: 2 }, { month: "2026-12", n: 3 }]
    const months = (await data.postsByMonth(all, now))!
    expect(months).toHaveLength(12)
    expect(months.slice(-2)).toEqual([{ label: "Nov 2026", value: 2 }, { label: "Dec 2026", value: 3 }])
    expect(months.reduce((n, m) => n + m.value, 0)).toBe(5)
  })
  it("splits guides into published and drafts", async () => {
    db.rows.guide = { _count: { _all: 5, publishedAt: 3 } }
    expect(await data.guidesByState(all)).toEqual({ published: 3, drafts: 2 })
  })
  it("keeps photos without an event under an empty key", async () => {
    db.rows.meetupPhoto = [{ eventId: null, _count: { _all: 4 } }]
    expect(await data.photosByEvent(all)).toEqual([{ key: "", n: 4 }])
  })
})
