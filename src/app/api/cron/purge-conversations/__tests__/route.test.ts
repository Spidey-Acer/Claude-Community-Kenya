// The Karibu conversation purge goes through the shared rejectUnlessCron guard
// in every environment: no CRON_SECRET is a 500, a missing or wrong header a
// 401, and nothing is purged either way.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({ prisma: { onboardingSession: { updateMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import { GET } from "../route"

function cron(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/cron/purge-conversations", {
      headers: authorization ? { authorization } : {},
    }),
  )
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret")
  vi.mocked(prisma.onboardingSession.updateMany).mockResolvedValue({ count: 3 } as never)
  vi.spyOn(console, "log").mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("purge-conversations auth", () => {
  it("returns 500 and purges nothing when CRON_SECRET is unset or only spaces", async () => {
    vi.stubEnv("CRON_SECRET", "")
    expect((await cron("Bearer ")).status).toBe(500)
    vi.stubEnv("CRON_SECRET", "   ")
    expect((await cron("Bearer    ")).status).toBe(500)
    expect(prisma.onboardingSession.updateMany).not.toHaveBeenCalled()
  })

  it("returns 401 and purges nothing for a missing or wrong header, outside production too", async () => {
    expect((await cron()).status).toBe(401)
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect(prisma.onboardingSession.updateMany).not.toHaveBeenCalled()
  })

  it("returns 401 in production for a wrong header", async () => {
    vi.stubEnv("NODE_ENV", "production")
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect(prisma.onboardingSession.updateMany).not.toHaveBeenCalled()
  })

  it("purges with the right secret and reports the count", async () => {
    const res = await cron("Bearer s3cret")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, purged: 3 })
  })
})
