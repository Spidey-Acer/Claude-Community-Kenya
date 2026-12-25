// A post may only show files that finalize has checked and copied to the
// member's final prefix, never a pending upload the member can still write to.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const create = vi.hoisted(() => vi.fn(async () => ({})))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: async () => ({ emailVerified: true, active: true, firstName: "A", lastName: "B" }) },
    communitySubmission: { create },
  },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: async () => ({ success: true, headers: {} }),
  RateLimits: {},
  perMember: (x: unknown) => x,
}))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: async () => "u1" }))
vi.mock("@/lib/gallery/r2", () => ({ publicUrl: (key: string) => `https://cdn.test/${key}` }))

import { POST } from "../route"

const post = (key: string) =>
  POST(
    new NextRequest("http://localhost/api/showcase", {
      method: "POST",
      body: JSON.stringify({
        title: "A thing I built",
        shortDescription: "A short line about the thing I built here.",
        fullDescription: "A longer description of the thing I built, long enough to pass the minimum.",
        media: [{ key, url: "https://cdn.test/x", width: 1, height: 1, kind: "image" }],
      }),
    }),
  )

beforeEach(() => create.mockClear())

describe("post media keys", () => {
  it("accepts a finalized file of the member", async () => {
    expect((await post("showcase/media/u1/abc")).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(1)
  })

  it.each(["showcase/pending/u1/abc", "showcase/media/u2/abc"])("refuses %s", async (key) => {
    expect((await post(key)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })
})
