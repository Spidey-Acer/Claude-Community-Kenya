// The member route must keep the opening time too, or a signed-in entrant
// could save from the dashboard before entries open.

import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({ run: vi.fn(), upsert: vi.fn() }))

vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/prisma", () => ({
  prisma: { impactLabMatchRun: { findFirst: db.run }, impactLabSubmission: { upsert: db.upsert } },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: vi.fn(async () => ({ success: true })), RateLimits: {} }))
vi.mock("@/lib/impact-lab/cohort-guard", () => ({ guardClosedCohort: vi.fn(async () => null) }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  resolveMemberEvent: vi.fn(async () => ({ cohort: "c", participantId: "p1", tracks: [] })),
}))
vi.mock("@/lib/impact-lab/member", () => ({
  checkMemberAccess: vi.fn(async () => ({ authorized: true, email: "a@example.test" })),
  extractFrozenTeams: () => [{ id: "t1", name: "Solo", memberIds: ["p1"] }],
}))

import { PUT } from "../route"

const save = () =>
  PUT(new NextRequest("http://localhost/api/impact-lab/submission?cohort=c", { method: "PUT", body: "{}" }))
const runOpening = (submissionsOpenAt: Date | null) =>
  db.run.mockResolvedValue({ id: "r1", result: {}, submissionsOpenAt, submissionsCloseAt: null })

beforeEach(() => vi.clearAllMocks())

describe("PUT and the opening time", () => {
  it("is refused before it, and writes nothing", async () => {
    runOpening(new Date(Date.now() + 60_000))
    const response = await save()
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ code: "SUBMISSIONS_NOT_OPEN" })
    expect(db.upsert).not.toHaveBeenCalled()
  })

  it.each([
    ["no opening time", null],
    ["a past opening time", new Date(0)],
  ])("goes on to the field check with %s", async (_name, openAt) => {
    runOpening(openAt)
    // An empty body: a 400 means the time check let it through.
    expect((await save()).status).toBe(400)
  })
})
