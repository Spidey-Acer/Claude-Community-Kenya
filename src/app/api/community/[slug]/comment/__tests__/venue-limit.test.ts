import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const state = vi.hoisted(() => ({ userId: "a" as string | null }))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: vi.fn(async () => state.userId) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { POST } from "../route"

/** One venue address. The body is invalid on purpose. */
const comment = async () => {
  const request = new NextRequest("http://localhost/x", {
    method: "POST",
    headers: { "x-vercel-forwarded-for": "198.51.100.30" },
    body: "not json",
  })
  return (await POST(request, { params: Promise.resolve({ slug: "s" }) })).status
}

describe("community comments on one venue address", () => {
  it("are counted per member when signed in, per address otherwise", async () => {
    for (let i = 0; i < 5; i++) expect(await comment()).not.toBe(429)
    expect(await comment()).toBe(429)
    state.userId = "b"
    expect(await comment()).not.toBe(429)
    state.userId = null
    for (let i = 0; i < 5; i++) expect(await comment()).not.toBe(429)
    expect(await comment()).toBe(429)
  })
})
