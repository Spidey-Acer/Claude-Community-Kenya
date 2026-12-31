// All five scheduled jobs record their run under the name vercel.json gives
// them, and an unauthorised call records nothing.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => ({ jobRun: { create: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() } }))
vi.mock("@/lib/ops/job-run-db", () => ({
  writeRecord: vi.fn(async (write: (d: typeof db) => unknown) => write(db)),
  onFreshConnection: vi.fn(async () => 0),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    onboardingSession: { updateMany: vi.fn(async () => ({ count: 1 })) },
    event: { findMany: vi.fn(async () => []) },
    eventGuest: { deleteMany: vi.fn(async () => ({ count: 2 })) },
    contactMessage: { deleteMany: vi.fn(async () => ({ count: 3 })) },
    impactLabPartnerApplication: { deleteMany: vi.fn(async () => ({ count: 4 })) },
  },
}))
vi.mock("@/lib/gallery/bundle", () => ({ isBundleStale: vi.fn(), buildEventBundle: vi.fn() }))

import vercel from "../../../../../vercel.json"

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "s3cret")
  vi.spyOn(console, "log").mockImplementation(() => undefined)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe.each(vercel.crons)("$path", ({ path }) => {
  const name = path.split("/").pop()!
  const call = async (authorization?: string) => {
    const { GET } = await import(`../${name}/route`)
    return GET(new NextRequest(`http://localhost${path}`, { headers: authorization ? { authorization } : {} }))
  }

  it("records its run", async () => {
    expect((await call("Bearer s3cret")).status).toBe(200)
    expect(vi.mocked(db.jobRun.create).mock.calls[0][0].data.job).toBe(name)
    expect(vi.mocked(db.jobRun.upsert).mock.calls[0][0].update).toMatchObject({ outcome: "ok" })
  })

  it("records nothing for an unauthorised call", async () => {
    expect((await call("Bearer nope")).status).toBe(401)
    expect(db.jobRun.create).not.toHaveBeenCalled()
  })
})
