// POST /api/admin/settings/change-password stamps passwordChangedAt with the
// app clock when, and only when, the password actually changes. That stamp is
// what ends every session issued before it (src/lib/session-revocation.ts).

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { email: "admin@example.com" } })),
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/rate-limit", () => ({
  rateLimit: vi.fn(async () => ({ success: true, headers: new Headers() })),
  RateLimits: { PASSWORD_RESET: {} },
}))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => {}),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("bcryptjs", () => ({
  default: {
    compare: vi.fn(async (plain: string) => plain === "current-pw"),
    hash: vi.fn(async () => "new-hash"),
  },
}))

import { prisma } from "@/lib/prisma"
import { POST } from "../route"

function change(currentPassword: string): NextRequest {
  return new NextRequest("http://localhost/api/admin/settings/change-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentPassword, newPassword: "a-new-password" }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u1",
    passwordHash: "old-hash",
    firstName: "A",
    lastName: "B",
    email: "admin@example.com",
  } as never)
  vi.mocked(prisma.user.update).mockResolvedValue({} as never)
})

describe("POST /api/admin/settings/change-password", () => {
  it("stamps passwordChangedAt with the new hash", async () => {
    const before = Date.now()

    const res = await POST(change("current-pw"))

    expect(res.status).toBe(200)
    expect(prisma.user.update).toHaveBeenCalledTimes(1)
    const data = vi.mocked(prisma.user.update).mock.calls[0][0].data as {
      passwordHash: string
      passwordChangedAt: Date
    }
    expect(data.passwordHash).toBe("new-hash")
    expect(data.passwordChangedAt).toBeInstanceOf(Date)
    expect(data.passwordChangedAt.getTime()).toBeGreaterThanOrEqual(before)
  })

  it("writes nothing when the current password is wrong", async () => {
    const res = await POST(change("wrong"))

    expect(res.status).toBe(400)
    expect(prisma.user.update).not.toHaveBeenCalled()
  })
})
