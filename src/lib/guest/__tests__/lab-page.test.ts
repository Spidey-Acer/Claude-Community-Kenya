// /dashboard/impact-lab: an account that has not confirmed its address is shown
// nothing of that address's lab history.

import { beforeEach, describe, expect, it, vi } from "vitest"

const user = vi.hoisted(() => ({ row: { emailVerified: false, emailConfirmedAt: null as Date | null } }))
const resolve = vi.hoisted(() => vi.fn(async () => []))
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "u1", email: "amina@example.test" } }) }))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: async () => user.row }, impactLabMatchRun: { findFirst: async () => null } },
}))
vi.mock("@/lib/email-verification", () => ({ REQUIRE_EMAIL_VERIFICATION: true }))
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveMemberEvents: resolve, openRegistrationEvent: async () => null }))
vi.mock("@/lib/impact-lab/rubric-store", () => ({ resolveRubric: async () => null }))
vi.mock("@/lib/conversations/queries", () => ({ getConversationsReportForEvent: async () => null }))
vi.mock("@/app/dashboard/solo-state", () => ({ requestedSoloEvent: async () => null, loadSoloState: vi.fn() }))
vi.mock("@/app/dashboard/impact-lab/ImpactLabClient", () => ({ ImpactLabClient: () => null }))
vi.mock("@/app/dashboard/VerifyEmailBanner", () => ({ VerifyEmailBanner: () => null }))

import ImpactLabPage from "@/app/dashboard/impact-lab/page"

const open = () => ImpactLabPage({ searchParams: Promise.resolve({}) })

beforeEach(() => {
  vi.clearAllMocks()
  user.row = { emailVerified: false, emailConfirmedAt: null }
})

describe("the lab page", () => {
  it("does not look up lab history for an unconfirmed address", async () => {
    await open()
    expect(resolve).not.toHaveBeenCalled()
  })

  it("does once the account is verified", async () => {
    user.row.emailVerified = true
    await open()
    expect(resolve).toHaveBeenCalledWith("amina@example.test", "u1")
  })
})
