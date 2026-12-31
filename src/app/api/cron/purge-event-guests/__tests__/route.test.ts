// The guest purge checks itself: it answers success only when a fresh
// connection sees nothing left past the cutoff.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const fresh = vi.hoisted(() => ({ count: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: { eventGuest: { deleteMany: vi.fn() } } }))
vi.mock("@/lib/ops/job-run-db", () => ({
  writeRecord: vi.fn(async () => undefined),
  onFreshConnection: vi.fn(async (read: (db: unknown) => unknown) => read({ eventGuest: fresh })),
}))

import { prisma } from "@/lib/prisma"
import { GET } from "../route"

const cron = () =>
  GET(new NextRequest("http://localhost/api/cron/purge-event-guests", { headers: { authorization: "Bearer s3cret" } }))

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret")
  vi.mocked(prisma.eventGuest.deleteMany).mockResolvedValue({ count: 5 } as never)
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("purge-event-guests self check", () => {
  it("succeeds when nothing is left, counting with the same condition", async () => {
    fresh.count.mockResolvedValue(0)
    const response = await cron()
    expect(await response.json()).toEqual({ success: true, deleted: 5 })
    expect(fresh.count.mock.calls[0][0]).toEqual(vi.mocked(prisma.eventGuest.deleteMany).mock.calls[0][0])
  })

  it("fails when rows are still there", async () => {
    fresh.count.mockResolvedValue(5)
    const response = await cron()
    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ success: false, error: "Purge failed" })
  })

  it("does not report success when the check itself fails", async () => {
    fresh.count.mockRejectedValue(new Error("no connection"))
    await expect(cron()).rejects.toThrow("no connection")
  })
})
