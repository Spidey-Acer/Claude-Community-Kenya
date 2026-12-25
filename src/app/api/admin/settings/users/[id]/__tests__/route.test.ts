// PATCH /api/admin/settings/users/[id]: an admin-set password stamps
// passwordChangedAt (ending the user's existing sessions); a role or active
// change without a new password does not.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(async () => ({
    authorized: true,
    user: { id: "admin1", name: "Admin", email: "admin@example.com" },
  })),
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => {}),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), update: vi.fn() } },
}))
vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async () => "new-hash") } }))

import { prisma } from "@/lib/prisma"
import { PATCH } from "../route"

function patch(body: Record<string, unknown>): Promise<Response> {
  const req = new NextRequest("http://localhost/api/admin/settings/users/u2", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  return PATCH(req, { params: Promise.resolve({ id: "u2" }) })
}

function updateData(): Record<string, unknown> {
  return vi.mocked(prisma.user.update).mock.calls[0][0].data as Record<string, unknown>
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(prisma.user.findUnique).mockResolvedValue({
    id: "u2",
    email: "member@example.com",
    role: "MEMBER",
    active: true,
  } as never)
  vi.mocked(prisma.user.update).mockResolvedValue({ id: "u2" } as never)
})

describe("PATCH /api/admin/settings/users/[id]", () => {
  it("stamps passwordChangedAt when the admin sets a new password", async () => {
    const before = Date.now()

    const res = await patch({ resetPassword: "a-new-password" })

    expect(res.status).toBe(200)
    const data = updateData()
    expect(data.passwordHash).toBe("new-hash")
    expect(data.passwordChangedAt).toBeInstanceOf(Date)
    expect((data.passwordChangedAt as Date).getTime()).toBeGreaterThanOrEqual(before)
  })

  it("does not stamp it for a role change alone", async () => {
    const res = await patch({ role: "MODERATOR" })

    expect(res.status).toBe(200)
    expect(updateData()).not.toHaveProperty("passwordChangedAt")
  })

  it.each([
    [{ role: "ADMIN" }, "You cannot change your own role"],
    [{ active: false }, "You cannot deactivate your own account"],
  ])("refuses to let a super admin apply %o to themselves", async (body, error) => {
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: "admin1", email: "admin@example.com", role: "SUPER_ADMIN", active: true } as never)

    const res = await patch(body)

    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe(error)
    expect(prisma.user.update).not.toHaveBeenCalled()
  })
})
