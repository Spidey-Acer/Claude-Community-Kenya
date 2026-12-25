// requireAdminSession lets in the roles the proxy lets in, and nobody else.

import { beforeEach, describe, expect, it, vi } from "vitest"

const session = vi.hoisted(() => ({ value: null as unknown }))
vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.value) }))
vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect ${to}`)
  }),
  notFound: vi.fn(() => {
    throw new Error("notFound")
  }),
}))

import { requireAdminSession } from "@/lib/auth-helpers"

beforeEach(() => {
  session.value = null
})

describe("requireAdminSession", () => {
  it.each(["SUPER_ADMIN", "ADMIN", "MODERATOR"])("lets %s in", async (role) => {
    session.value = { user: { id: "u", role } }
    await expect(requireAdminSession()).resolves.toBe(session.value)
  })

  it.each(["MEMBER", undefined, "OWNER"])("answers not found to role %s", async (role) => {
    session.value = { user: { id: "u", role } }
    await expect(requireAdminSession()).rejects.toThrow("notFound")
  })

  it("sends a signed-out visitor to sign in", async () => {
    await expect(requireAdminSession()).rejects.toThrow("redirect /admin/login")
  })
})
