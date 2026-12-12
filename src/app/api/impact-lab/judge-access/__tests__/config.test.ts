// POST /api/impact-lab/judge-access when the access code is not configured.
//
// There is no built-in code any more. An unset JUDGE_ACCESS_CODE must fail
// closed with a 500 that says so, never fall back to the old event code, and
// a configured code must be the only one accepted.
//
// The route module is re-imported per test so the env stubbed here is the env
// the module sees, however and whenever it reads it.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: { impactLabMatchRun: { findFirst: vi.fn(async () => null) } },
}))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { FORM: {}, READ: {}, JUDGE_ACCESS: {}, JUDGE_READ: {}, MEMBER_ACTION: {} },
}))
vi.mock("next/headers", () => ({ cookies: vi.fn() }))
vi.mock("@/lib/impact-lab/events/event-store", () => ({ singleLiveCohort: vi.fn(async () => null) }))

const OLD_EVENT_CODE = "2077"

async function signIn(code: string) {
  const { POST } = await import("../route")
  return POST(
    new NextRequest("http://localhost/api/impact-lab/judge-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, name: "Favor Ruhiu" }),
    }),
  )
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("AUTH_SECRET", "test-signing-key")
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe("judge access code configuration", () => {
  it("refuses with 500 'not configured' in production when JUDGE_ACCESS_CODE is unset", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("JUDGE_ACCESS_CODE", "")

    const res = await signIn(OLD_EVENT_CODE)
    const json = await res.json()

    expect(res.status).toBe(500)
    expect(json.success).toBe(false)
    expect(json.error).toMatch(/not configured/i)
    expect(res.cookies.get("il_judge")).toBeUndefined()
  })

  it("treats a whitespace-only JUDGE_ACCESS_CODE as unset", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("JUDGE_ACCESS_CODE", "   ")

    const res = await signIn("   ")
    expect(res.status).toBe(500)
  })

  it("does not accept the old event code when the env sets another code", async () => {
    vi.stubEnv("JUDGE_ACCESS_CODE", "5150")

    expect((await signIn(OLD_EVENT_CODE)).status).toBe(401)
    expect((await signIn("5150")).status).toBe(200)
  })
})
