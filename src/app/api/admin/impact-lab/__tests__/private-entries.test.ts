// A short-entry event's entries are private: the three routes that would hand
// an entry to a model refuse before reading it.
import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { SEASON_FINALE_COHORT } from "@/lib/impact-lab/event-format"

const model = vi.hoisted(() => vi.fn())
const read = vi.hoisted(() => vi.fn(async () => ({ id: "r", teams: [] })))
vi.mock("ai", () => ({ generateObject: model }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rbac", () => ({ checkApiPermission: async () => ({ authorized: true, user: { id: "a", name: "A", email: "a@example.test" } }) }))
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => ({ success: true }), RateLimits: {} }))
vi.mock("@/lib/impact-lab/judge-access", () => ({ readJudgeSession: async () => null }))
vi.mock("@/lib/impact-lab/event-store", () => ({ resolveAdminCohort: async () => SEASON_FINALE_COHORT }))
vi.mock("@/lib/impact-lab/rubric-store", () => ({ resolveRubric: read }))
vi.mock("@/lib/prisma", () => ({ prisma: new Proxy({}, { get: () => new Proxy({}, { get: () => read }) }) }))

import { POST as assist } from "../judging/assist/route"
import { POST as writeup } from "../judging/writeup/route"
import { POST as reviews } from "../reviews/route"

const routes = [
  ["judging assist", assist, { teamId: "t" }],
  ["judging writeup", writeup, { teamId: "t", action: "draft" }],
  ["reviews", reviews, { action: "generate" }],
] as const

describe("private entries and AI", () => {
  it.each(routes)("%s refuses", async (_name, post, body) => {
    const res = await post(new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) }))
    expect(res.status).toBe(403)
    expect((await res.json()).code).toBe("ENTRIES_PRIVATE")
    expect(model).not.toHaveBeenCalled()
  })
})
