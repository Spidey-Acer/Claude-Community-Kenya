import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

const logAudit = vi.hoisted(() => vi.fn())
const model = vi.hoisted(() => ({
  findUnique: vi.fn(async () => ({ id: "x", email: "a@example.test", name: "A" })),
  update: vi.fn(async () => ({ id: "x" })),
}))

vi.mock("@/lib/prisma", () => ({
  prisma: { joinApplication: model, speakerApplication: model, demoRequest: model, ideaSubmission: model, volunteerApplication: model },
}))
vi.mock("@/lib/audit-log", () => ({ logAudit, getRequestMetadata: () => ({}) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rbac", () => ({ checkApiPermission: async () => ({ authorized: true, user: { id: "u", name: "U", email: "u@example.test" } }) }))
vi.mock("@/lib/email", () => ({ sendApplicationReviewEmail: vi.fn(async () => true) }))

const routes = {
  applications: () => import("../applications/[id]/route"),
  speakers: () => import("../speakers/[id]/route"),
  demos: () => import("../demos/[id]/route"),
  ideas: () => import("../ideas/[id]/route"),
  volunteers: () => import("../volunteers/[id]/route"),
}

beforeEach(() => logAudit.mockClear())

describe.each(Object.entries(routes))("%s decision audit", (_name, load) => {
  it.each([
    ["UNDER_REVIEW", "UPDATE"],
    ["APPROVED", "APPROVE"],
    ["REJECTED", "REJECT"],
  ])("%s is logged as %s", async (status, action) => {
    const { PATCH } = await load()
    const request = new NextRequest("http://test/x", { method: "PATCH", body: JSON.stringify({ status }) })
    await PATCH(request, { params: Promise.resolve({ id: "x" }) })
    expect(logAudit).toHaveBeenCalledWith(expect.objectContaining({ action }))
  })
})
