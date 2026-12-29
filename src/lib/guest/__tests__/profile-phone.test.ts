// /api/impact-lab/profile for a team lab: an account that never proved the
// address may hold someone else's, so it gets no phone number and changes
// nothing on the row. Made-up people only.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const proven = vi.hoisted(() => vi.fn())
const db = vi.hoisted(() => ({ findUnique: vi.fn(), update: vi.fn(), create: vi.fn() }))
vi.mock("@/lib/guest/proof", () => ({ isAddressProven: proven }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async () => ({ success: true, headers: new Headers() }),
  RateLimits: { MEMBER_ACTION: {} },
}))
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabParticipant: db } }))
vi.mock("@/lib/impact-lab/cohort-guard", () => ({ guardClosedCohort: async () => null }))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/impact-lab/member", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/member")>()),
  checkMemberAccess: async () => ({ authorized: true, email: "amina@example.test", userId: "u1" }),
}))
vi.mock("@/lib/impact-lab/event-store", () => ({
  openRegistrationEvent: async () => ({ cohort: "impact-lab-2026-07" }),
  resolveMemberEvent: async () => ({ participantId: "p1", cohort: "impact-lab-2026-07", name: "Lab" }),
}))

import { GET, POST, PUT } from "@/app/api/impact-lab/profile/route"

const ROW = { id: "p1", fullName: "Amina", email: "amina@example.test", phone: "0700000000" }
const valid = {
  fullName: "Amina", experienceLevel: "BEGINNER", primaryRole: "Developer", secondaryRoles: [], technicalSkills: [],
  interests: [], availability: [], projectIdeas: null, preferredTeammates: [], blockedTeammates: [],
  consentToMatch: true, consentToShareContact: false,
}
const request = (method: string) =>
  new NextRequest("http://localhost/api/impact-lab/profile", {
    method,
    ...(method === "GET" ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(valid) }),
  })

beforeEach(() => {
  vi.clearAllMocks()
  db.findUnique.mockResolvedValue(ROW)
  db.update.mockResolvedValue(ROW)
})

describe("an account that never proved the address", () => {
  beforeEach(() => proven.mockResolvedValue(false))

  it.each([["GET", GET], ["POST", POST]] as const)("is given no phone number by %s", async (method, handler) => {
    const body = await (await handler(request(method))).json()
    expect(body.profile.fullName).toBe("Amina")
    expect(body.profile.phone).toBeNull()
    expect(proven).toHaveBeenCalledWith("u1", "amina@example.test")
  })

  it("cannot change the row", async () => {
    const res = await PUT(request("PUT"))
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe("EMAIL_UNVERIFIED")
    expect(db.update).not.toHaveBeenCalled()
  })
})

describe("a confirmed account", () => {
  beforeEach(() => proven.mockResolvedValue(true))

  it("sees its phone number and saves", async () => {
    expect((await (await GET(request("GET"))).json()).profile.phone).toBe("0700000000")
    const res = await PUT(request("PUT"))
    expect(res.status).toBe(200)
    expect((await res.json()).profile.phone).toBe("0700000000")
    expect(db.update).toHaveBeenCalledTimes(1)
  })
})
