import { beforeEach, describe, expect, it, vi } from "vitest"
import { hasPermission, type AdminResource, type UserRole } from "@/lib/rbac"
import { getActivity, getCommunity, getLabs, getLog, getSeason, getWaiting } from "../dashboard-data"
import type { Can } from "../nav"
import { waitingCounts } from "../waiting-counts"

const db = vi.hoisted(() => ({ read: new Set<string>(), calls: 0, rows: {} as Record<string, unknown[]> }))

vi.mock("@/lib/prisma", () => {
  const answer = (model: string, value: unknown) => async () => (db.read.add(model), db.calls++, value)
  return {
    prisma: new Proxy({}, {
      get: (_t, model: string) =>
        // Raw reads are named by the table they select from.
        model === "$queryRaw"
          ? (sql: TemplateStringsArray) => answer(/FROM (\w+)/.exec(sql.join(" "))![1], [])()
          : {
              findMany: () => answer(model, db.rows[model] ?? [])(),
              count: () => answer(model, 0)(),
              groupBy: () => answer(model, db.rows[model] ?? [])(),
            },
    }),
  }
})

const MODELS: [AdminResource, string][] = [
  ["applications", "joinApplication"],
  ["speakers", "speakerApplication"],
  ["demos", "demoRequest"],
  ["ideas", "ideaSubmission"],
  ["volunteers", "volunteerApplication"],
  ["contact", "contactMessage"],
  ["reports", "contentReport"],
  ["partners", "impactLabPartnerApplication"],
]
/** What the other panels read, and the permission each needs. */
const PANELS: [AdminResource, string][] = [
  ["events", "event"],
  ["users", "users"],
  ["users", "newsletterSubscriber"],
  ["users", "audit_logs"],
  ["users", "auditLog"],
  ["community", "communitySubmission"],
  ["community", "showcaseReaction"],
  ["impact-lab", "impactLabEvent"],
  ["impact-lab", "impactLabParticipant"],
  ["impact-lab", "impactLabSubmission"],
]
const now = new Date("2026-12-25T09:00:00Z")
const dashboard = (can: Can) =>
  Promise.all([getWaiting(can, now), getSeason(can, now), getCommunity(can, now), getLabs(can), getActivity(can, now), getLog(can)])

beforeEach(() => {
  db.read.clear()
  db.calls = 0
  db.rows = {}
})

describe.each(["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"] satisfies UserRole[])("%s", (role) => {
  const can: Can = (resource, action) => hasPermission(role, resource, action)

  it.each(["waiting list", "menu counts"])("the %s reads only what the role may view", async (which) => {
    await (which === "menu counts" ? waitingCounts(can) : getWaiting(can, now))
    for (const [resource, model] of MODELS) expect([model, db.read.has(model)]).toEqual([model, can(resource, "view")])
  })

  it("reads each other panel only with its permission", async () => {
    await dashboard(can)
    for (const [resource, model] of PANELS) expect([model, db.read.has(model)]).toEqual([model, can(resource, "view")])
  })
})

// One permission taken away at a time: removing any single check turns a row red.
describe.each([...MODELS, ...PANELS])("without %s", (denied, model) => {
  it(`nothing reads ${model}`, async () => {
    const can: Can = (resource) => resource !== denied
    await Promise.all([dashboard(can), waitingCounts(can)])
    expect(db.read.has(model)).toBe(false)
  })
})

describe("the dashboard's weight", () => {
  it("makes no more database calls than the 18 it made before, plus 6", async () => {
    await dashboard(() => true)
    expect(db.calls).toBeLessThanOrEqual(24)
  })
})

describe("getWaiting", () => {
  it("counts past 200 from one source", async () => {
    db.rows.joinApplication = Array.from({ length: 250 }, (_, i) => ({ id: `${i}`, name: "n", email: "e@example.test", createdAt: now }))
    expect(await getWaiting((r) => r === "applications", now)).toHaveLength(250)
  })
})

describe("getSeason", () => {
  const overnight = { id: "e", title: "t", city: "c", date: new Date("2026-12-30T21:00:00Z"), time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT", status: "UPCOMING" }

  it("keeps an event that runs past midnight as next until it ends", async () => {
    db.rows.event = [overnight]
    expect((await getSeason(() => true, new Date("2027-01-01T03:00:00Z")))?.next?.id).toBe("e")
    expect((await getSeason(() => true, new Date("2027-01-01T06:00:00Z")))?.next).toBeNull()
  })
})
