// The app's client must run on the guarded pool, not on one of the adapter's own.

import { describe, expect, it, vi } from "vitest"

const seen = vi.hoisted(() => ({ pool: { guarded: true }, adapter: [] as unknown[], connection: [] as string[] }))
vi.mock("../prisma-pool", () => ({
  TRANSACTION_MAX_WAIT_MS: 25_000,
  createPool: vi.fn((url: string) => {
    seen.connection.push(url)
    return seen.pool
  }),
}))
vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    constructor(arg: unknown) {
      seen.adapter.push(arg)
    }
  },
}))
vi.mock("@/generated/prisma/client", () => ({ PrismaClient: class {} }))

describe("prisma client", () => {
  it("is built on the pool from createPool", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://x@127.0.0.1:1/x")
    await import("../prisma")
    expect(seen.connection).toEqual(["postgresql://x@127.0.0.1:1/x"])
    expect(seen.adapter).toEqual([seen.pool])
    expect(seen.adapter[0]).toBe(seen.pool)
    vi.unstubAllEnvs()
  })
})
