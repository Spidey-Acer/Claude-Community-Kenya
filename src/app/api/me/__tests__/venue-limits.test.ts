import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const state = vi.hoisted(() => ({ userId: "a" }))
vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: state.userId, email: `${state.userId}@example.com` } })),
}))
vi.mock("@/lib/auth-helpers", () => ({ getSessionUserId: vi.fn(async () => state.userId) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { PATCH } from "@/app/api/me/route"
import { POST } from "@/app/api/showcase/[slug]/react/route"

/** One venue: every request arrives from the same address. The body is invalid on purpose. */
const request = (method: string) =>
  new NextRequest("http://localhost/x", {
    method,
    headers: { "x-vercel-forwarded-for": "198.51.100.20" },
    body: "not json",
  })

const react = async () => (await POST(request("POST"), { params: Promise.resolve({ slug: "s" }) })).status
const saveProfile = async () => (await PATCH(request("PATCH"))).status

describe.each([
  ["showcase reactions", 20, react],
  ["profile saves", 10, saveProfile],
])("%s on one venue address", (_name, cap, call) => {
  it("are counted per member", async () => {
    state.userId = "a"
    for (let i = 0; i < cap; i++) expect(await call()).not.toBe(429)
    expect(await call()).toBe(429)
    state.userId = "b"
    expect(await call()).not.toBe(429)
  })
})
