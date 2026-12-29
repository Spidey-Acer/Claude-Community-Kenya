// POST /api/impact-lab/profile hands back an existing row for the session's
// address. At a solo event that address must be proven first.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const find = vi.hoisted(() => vi.fn())
const proven = vi.hoisted(() => vi.fn(async () => false))
vi.mock("@/lib/guest/proof", () => ({ isAddressProven: proven }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async () => ({ success: true, headers: new Headers() }),
  RateLimits: { MEMBER_ACTION: {} },
}))
vi.mock("@/lib/prisma", () => ({ prisma: { impactLabParticipant: { findUnique: find, create: vi.fn() } } }))
vi.mock("@/lib/impact-lab/member", async (original) => ({
  ...(await original<typeof import("@/lib/impact-lab/member")>()),
  checkMemberAccess: async () => ({ authorized: true, email: "amina@example.test", userId: "u1" }),
}))
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/impact-lab/event-store", () => ({
  openRegistrationEvent: async () => ({ cohort: "impact-lab-season-finale-2026-12" }),
  getEventByCohort: async () => ({ cohort: "impact-lab-season-finale-2026-12", status: "LIVE" }),
  resolveMemberEvent: async () => null,
}))

import { POST } from "@/app/api/impact-lab/profile/route"

beforeEach(() => vi.clearAllMocks())

describe("registering for a solo event", () => {
  it("is refused, and reads no row, until the address is confirmed", async () => {
    const res = await POST(new NextRequest("http://localhost/api/impact-lab/profile", { method: "POST", body: "{}" }))
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe("EMAIL_UNVERIFIED")
    expect(find).not.toHaveBeenCalled()
  })
})
