// Proves each limit keeps its own counter. The counter used to be keyed by its
// numbers alone, so every 3-a-day preset (showcase posts, blog drafts and six
// site forms) drained one shared allowance per IP, and a venue is one IP for
// the whole room (incident 2026-11-29). Runs the in-memory path: the Upstash
// env is blanked so nothing here can reach a real Redis.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

function fromIp(ip: string): NextRequest {
  return new NextRequest("http://localhost/x", {
    method: "POST",
    headers: { "x-forwarded-for": ip },
  })
}

beforeEach(() => {
  vi.resetModules()
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "")
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "")
  vi.stubEnv("KV_REST_API_URL", "")
  vi.stubEnv("KV_REST_API_TOKEN", "")
})
afterEach(() => vi.unstubAllEnvs())

// Each test re-imports the module (fresh in-memory store), which can exceed
// the 5s default under a loaded full-suite run.
describe("rate-limit counters", { timeout: 30_000 }, () => {
  it("keeps two presets with identical numbers on separate counters", async () => {
    const { rateLimit, RateLimits } = await import("../rate-limit")
    const a = RateLimits.SPEAKER_APPLY
    const b = RateLimits.IDEA_SUBMIT
    // The trap only exists when the numbers match, so pin that they do.
    expect([a.maxRequests, a.windowInSeconds]).toEqual([b.maxRequests, b.windowInSeconds])

    const venue = fromIp("203.0.113.7")
    for (let i = 0; i < a.maxRequests; i++) {
      expect((await rateLimit(venue, a)).success).toBe(true)
    }
    expect((await rateLimit(venue, a)).success).toBe(false)
    expect((await rateLimit(venue, b)).success).toBe(true)
  })

  it("keeps two members on one venue IP apart on the showcase post limit", async () => {
    const { rateLimit, RateLimits } = await import("../rate-limit")
    const member = (id: string) => ({ ...RateLimits.SHOWCASE_POST, identifier: () => `user:${id}` })
    const venue = fromIp("203.0.113.8")

    for (let i = 0; i < RateLimits.SHOWCASE_POST.maxRequests; i++) {
      expect((await rateLimit(venue, member("amina"))).success).toBe(true)
    }
    expect((await rateLimit(venue, member("amina"))).success).toBe(false)
    expect((await rateLimit(venue, member("brian"))).success).toBe(true)
  })

  it("gives showcase posts and uploads room for a 5-file post", async () => {
    const { RateLimits } = await import("../rate-limit")
    const { MAX_MEDIA_PER_POST } = await import("../showcase/constants")
    // Presign + finalize share one budget: each file costs two hits.
    expect(RateLimits.SHOWCASE_UPLOAD.maxRequests).toBeGreaterThan(2 * MAX_MEDIA_PER_POST)
    // The post cap counts attempts (it runs before validation), so it must
    // survive a few rejected tries without locking the member out.
    expect(RateLimits.SHOWCASE_POST.maxRequests).toBeGreaterThanOrEqual(10)
  })

  it("names every preset after its own key, so no two presets can share a counter", async () => {
    const { RateLimits } = await import("../rate-limit")
    for (const [key, preset] of Object.entries(RateLimits)) {
      expect(preset.name).toBe(key)
    }
  })
})
