// The rubric is read before the transaction: inside it, the read would take a
// second pool connection while the first holds the run lock.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const order = vi.hoisted(() => [] as string[])
vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabMatchRun: { findFirst: vi.fn(async () => ({ id: "run-1" })) },
    $transaction: vi.fn(async () => {
      order.push("transaction")
      return { ok: false, status: 404, error: "Run not found." }
    }),
  },
}))
vi.mock("@/lib/impact-lab/rubric-store", () => ({
  resolveRubric: vi.fn(async () => {
    order.push("rubric")
    return {}
  }),
}))
vi.mock("@/lib/impact-lab/event-store", () => ({
  resolveAdminCohort: vi.fn(async () => "impact-lab-2026-09"),
  getEventByCohort: vi.fn(async () => null),
}))
vi.mock("@/lib/impact-lab/cohort-guard", () => ({ guardClosedCohort: vi.fn(async () => null) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  RateLimits: { ADMIN: {} },
  rateLimit: vi.fn(async () => ({ success: true, headers: {} })),
}))
vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(async () => ({ authorized: true, user: { id: "u", name: "A", email: "a@b.co", role: "ADMIN" } })),
}))

import { POST as correct } from "../route"
import { POST as publish } from "../../publish/route"

const body = {
  announcedTeamIds: ["t1"], announcedTrackWinnerIds: [], announcementMode: "podium", confirmPodium: true,
  allowUnscored: false, confirmNoWinners: false, acknowledgeUnderJudged: false, acknowledgeTies: false,
}

beforeEach(() => {
  order.length = 0
})

describe.each([["correct", correct], ["publish", publish]] as const)("POST results/%s", (name, POST) => {
  it("resolves the rubric before the transaction", async () => {
    const response = await POST(
      new NextRequest(`http://localhost/api/admin/impact-lab/results/${name}`, { method: "POST", body: JSON.stringify({ ...body, confirm: name.toUpperCase() }) }),
    )
    expect(response.status).toBe(404)
    expect(order).toEqual(["rubric", "transaction"])
  })
})
