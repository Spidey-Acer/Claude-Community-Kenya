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
const rateLimit = vi.hoisted(() => vi.fn<(request: unknown, config: unknown) => Promise<{ success: boolean; headers: object }>>(async () => ({ success: true, headers: {} })))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit,
  RateLimits: { SHOWCASE_POST: { name: "post" }, SHOWCASE_UPLOAD: { name: "upload" } },
  perMember: (x: unknown) => x,
}))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: async () => "u1" }))
const objectExists = vi.hoisted(() => vi.fn(async () => true))
vi.mock("@/lib/gallery/r2", () => ({ publicUrl: (key: string) => `https://cdn.test/${key}`, objectExists }))

import { POST } from "../route"

const post = (key: string, extra: object = {}) =>
  POST(
    new NextRequest("http://localhost/api/showcase", {
      method: "POST",
      body: JSON.stringify({
        title: "A thing I built",
        shortDescription: "A short line about the thing I built here.",
        fullDescription: "A longer description of the thing I built, long enough to pass the minimum.",
        media: [{ key, url: "https://cdn.test/x", width: 1, height: 1, kind: "image", ...extra }],
      }),
    }),
  )

const KEY = "showcase/media/u1/0b8e6f2a-91c4-4d7e-a3b1-5c6d7e8f9a0b"

beforeEach(() => {
  create.mockClear()
  objectExists.mockClear()
  objectExists.mockResolvedValue(true)
})

describe("post media keys", () => {
  it("accepts a finalized file of the member", async () => {
    expect((await post(KEY)).status).toBe(201)
    expect(objectExists).toHaveBeenCalledWith(KEY)
  })

  it.each([
    "showcase/pending/u1/0b8e6f2a-91c4-4d7e-a3b1-5c6d7e8f9a0b",
    KEY.replace("/u1/", "/u2/"),
    "showcase/media/u1/abc",
    "showcase/media/u1/../u2/0b8e6f2a-91c4-4d7e-a3b1-5c6d7e8f9a0b",
    "showcase/media/u1/%2e%2e/u2/x",
    "showcase/media/u1/..\\u2",
    `${KEY}/..`,
    `${KEY}?x=1`,
    `${KEY}#x`,
    `${KEY}%2f`,
    `${KEY}\n`,
  ])("refuses %s", async (key) => {
    expect((await post(key)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it("refuses a well-formed key that finalize never wrote", async () => {
    objectExists.mockResolvedValue(false)
    expect((await post(KEY)).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it("answers a storage fault plainly and leaves the day's posts alone", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    rateLimit.mockClear()
    objectExists.mockRejectedValue(new Error("socket hang up"))
    const response = await post(KEY)
    expect(response.status).toBe(503)
    expect((await response.json()).error).toBe("Your files could not be checked just now. Please try again.")
    expect(rateLimit.mock.calls.map((c) => c[1])).toEqual([{ name: "upload" }])
    expect(create).not.toHaveBeenCalled()
  })

  it("keeps no poster address from the request", async () => {
    expect((await post(KEY, { posterUrl: `https://cdn.test/${KEY}/../../x` })).status).toBe(201)
    const [[{ data }]] = create.mock.calls as unknown as [[{ data: { media: object[] } }]]
    expect(data.media[0]).not.toHaveProperty("posterUrl")
  })
})
