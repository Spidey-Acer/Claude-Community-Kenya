// Recording has its own client, so nothing it abandons can reach the
// connections the jobs use.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const made = vi.hoisted(() => ({ configs: [] as Record<string, unknown>[], closed: 0 }))
vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    constructor(config: Record<string, unknown>) {
      made.configs.push(config)
    }
  },
}))
vi.mock("@/generated/prisma/client", () => ({
  PrismaClient: class {
    async $disconnect() {
      made.closed++
    }
  },
}))

beforeEach(() => {
  vi.resetModules()
  made.configs.length = 0
  made.closed = 0
  vi.stubEnv("DATABASE_URL", "postgresql://x@127.0.0.1:1/x")
})
afterEach(() => vi.unstubAllEnvs())

describe("writeRecord", () => {
  it("uses one connection of its own, with short limits set on it", async () => {
    const { writeRecord } = await import("../job-run-db")
    await writeRecord(async () => 1)
    await writeRecord(async () => 1)
    expect(made.configs).toEqual([
      expect.objectContaining({
        max: 1, connectionTimeoutMillis: 1500, lock_timeout: 1500, statement_timeout: 1800, query_timeout: 1900,
      }),
    ])
  })

  it("drops the server limits, keeping the rest, when the pooler refuses them", async () => {
    const { writeRecord } = await import("../job-run-db")
    const write = vi.fn()
      .mockRejectedValueOnce(new Error("unsupported startup parameter: lock_timeout"))
      .mockResolvedValue(1)
    await writeRecord(write)
    expect(write).toHaveBeenCalledTimes(2)
    expect(made.configs[1]).toMatchObject({ max: 1, connectionTimeoutMillis: 1500, query_timeout: 1900 })
    expect(made.configs[1]).not.toHaveProperty("lock_timeout")
    expect(made.configs[1]).not.toHaveProperty("statement_timeout")
  })

  it("passes any other failure on, and refuses to guess a database", async () => {
    const { writeRecord } = await import("../job-run-db")
    await expect(writeRecord(async () => { throw new Error("locked") })).rejects.toThrow("locked")
    vi.stubEnv("DATABASE_URL", "")
    vi.resetModules()
    await expect((await import("../job-run-db")).writeRecord(async () => 1)).rejects.toThrow()
  })
})

describe("onFreshConnection", () => {
  it("opens a new connection for each read and closes it", async () => {
    const { onFreshConnection } = await import("../job-run-db")
    await expect(onFreshConnection(async () => 7)).resolves.toBe(7)
    await expect(onFreshConnection(async () => { throw new Error("x") })).rejects.toThrow("x")
    expect(made.configs).toHaveLength(2)
    expect(made.closed).toBe(2)
  })
})
