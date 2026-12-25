import { beforeEach, describe, expect, it, vi } from "vitest"
import { hasPermission, type AdminResource, type UserRole } from "@/lib/rbac"
import { getFigures, getLog, getNextEvent, getWaiting } from "../dashboard-data"
import type { Can } from "../nav"
import { waitingCounts } from "../waiting-counts"

const db = vi.hoisted(() => ({ read: new Set<string>(), rows: {} as Record<string, unknown[]> }))

vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, {
    get: (_t, model: string) => ({
      findMany: async () => (db.read.add(model), db.rows[model] ?? []),
      count: async () => (db.read.add(model), 0),
    }),
  }),
}))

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
const now = new Date("2026-12-25T09:00:00Z")
const all = async (can: Can) => {
  await Promise.all([getWaiting(can, now), getFigures(can, now), getLog(can), waitingCounts(can)])
}

beforeEach(() => {
  db.read.clear()
  db.rows = {}
})

describe.each(["SUPER_ADMIN", "ADMIN", "MODERATOR", "MEMBER"] satisfies UserRole[])("%s", (role) => {
  const can: Can = (resource, action) => hasPermission(role, resource, action)

  it.each(["waiting list", "menu counts"])("the %s reads only what the role may view", async (which) => {
    await (which === "menu counts" ? waitingCounts(can) : getWaiting(can, now))
    for (const [resource, model] of MODELS) expect([model, db.read.has(model)]).toEqual([model, can(resource, "view")])
  })

  it("reads figures and the log only with their permissions", async () => {
    await getFigures(can, now)
    expect(db.read.has("event")).toBe(can("events", "view"))
    await getLog(can)
    expect(db.read.has("auditLog")).toBe(can("users", "view"))
  })
})

// One permission taken away at a time: removing any single check turns a row red.
describe.each([...MODELS, ["events", "event"], ["users", "auditLog"]] as [AdminResource, string][])("without %s", (denied, model) => {
  it(`nothing reads ${model}`, async () => {
    await all((resource) => resource !== denied)
    expect(db.read.has(model)).toBe(false)
  })
})

describe("getWaiting", () => {
  it("counts past 200 from one source", async () => {
    db.rows.joinApplication = Array.from({ length: 250 }, (_, i) => ({ id: `${i}`, name: "n", email: "e@example.test", createdAt: now }))
    expect(await getWaiting((r) => r === "applications", now)).toHaveLength(250)
  })
})

describe("getNextEvent", () => {
  const overnight = { id: "e", date: new Date("2026-12-30T21:00:00Z"), time: "5 PM Thu 31 Dec to 8 AM Fri 1 Jan EAT" }

  it("keeps an event that runs past midnight until it ends", async () => {
    vi.useFakeTimers()
    db.rows.event = [overnight]
    vi.setSystemTime(new Date("2027-01-01T03:00:00Z"))
    expect((await getNextEvent(new Date()))?.id).toBe("e")
    vi.setSystemTime(new Date("2027-01-01T06:00:00Z"))
    expect(await getNextEvent(new Date())).toBeNull()
    vi.useRealTimers()
  })
})
