import { describe, expect, it, vi } from "vitest"

const role = vi.hoisted(() => ({ current: "ADMIN" }))
const read = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth-helpers", () => ({ requireAdminSession: vi.fn() }))
vi.mock("@/auth", () => ({ auth: async () => ({ user: { role: role.current } }) }))
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`)
  },
}))
vi.mock("@/lib/prisma", () => ({ prisma: { siteSettings: { findUnique: read }, user: { findMany: read } } }))

import SettingsPage from "../page"

describe("settings", () => {
  it.each(["ADMIN", "MODERATOR", "MEMBER"])("sends %s away before reading anything", async (r) => {
    role.current = r
    await expect(SettingsPage()).rejects.toThrow("redirect /admin")
    expect(read).not.toHaveBeenCalled()
  })
})
