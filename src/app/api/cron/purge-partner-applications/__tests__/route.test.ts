// The partner-application purge (D2): fails closed without the cron secret,
// deletes by the retention rule in partnerPurgeWhere, and reports a count only.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({ prisma: { impactLabPartnerApplication: { deleteMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import { partnerPurgeWhere } from "@/lib/impact-lab/partner-application"
import { GET } from "../route"
import vercel from "../../../../../../vercel.json"

const NOW = new Date("2026-12-15T05:00:00Z")
const table = prisma.impactLabPartnerApplication

function cron(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/cron/purge-partner-applications", {
      headers: authorization ? { authorization } : {},
    }),
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  vi.mocked(table.deleteMany).mockResolvedValue({ count: 3 } as never)
  vi.stubEnv("CRON_SECRET", "s3cret")
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("purge-partner-applications auth", () => {
  it("returns 500 and deletes nothing when the cron secret is unset", async () => {
    vi.stubEnv("CRON_SECRET", "")
    expect((await cron("Bearer ")).status).toBe(500)
    expect(table.deleteMany).not.toHaveBeenCalled()
  })

  it("returns 401 and deletes nothing for a missing or wrong header", async () => {
    expect((await cron()).status).toBe(401)
    expect((await cron("Bearer wrong")).status).toBe(401)
    expect((await cron("Bearer s3creX")).status).toBe(401)
    expect(table.deleteMany).not.toHaveBeenCalled()
  })
})

describe("purge-partner-applications deletion", () => {
  it("deletes by the retention rule, counted from now, and reports a count only", async () => {
    const response = await cron("Bearer s3cret")
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ success: true, deleted: 3 })
    expect(table.deleteMany).toHaveBeenCalledWith({ where: partnerPurgeWhere(NOW) })
  })

  it("returns 500 with a fixed message when the delete fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.mocked(table.deleteMany).mockRejectedValueOnce(new Error("db down"))
    const response = await cron("Bearer s3cret")
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ success: false, error: "Purge failed" })
  })

  it("is scheduled daily in vercel.json", () => {
    expect(vercel.crons).toContainEqual({ path: "/api/cron/purge-partner-applications", schedule: "0 5 * * *" })
  })
})
