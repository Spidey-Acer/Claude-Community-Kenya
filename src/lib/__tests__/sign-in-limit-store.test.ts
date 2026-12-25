import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/rate-limit", () => ({
  getRedisClient: () => ({
    multi: () => {
      throw new Error("redis down")
    },
  }),
}))

afterEach(() => vi.unstubAllEnvs())

describe("when the counter cannot be read", () => {
  it("refuses in production, as the per-address limit does", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const { reserveSignInTry } = await import("@/lib/sign-in-limit")
    await expect(reserveSignInTry("a@example.com", new Headers())).rejects.toThrow()
  })

  it("counts in memory outside production, as the per-address limit does", async () => {
    const { reserveSignInTry } = await import("@/lib/sign-in-limit")
    expect((await reserveSignInTry("a@example.com", new Headers())).ok).toBe(true)
  })
})
