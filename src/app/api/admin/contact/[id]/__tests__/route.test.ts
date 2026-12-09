// DELETE /api/admin/contact/[id]: only a role holding contact:delete (super
// admin) may erase a message. The real checkApiPermission runs; only the
// session, request headers, CSRF, Prisma and the audit log are mocked.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const session = vi.hoisted(() => ({ current: null as null | { user: Record<string, string> } }))

vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.current) }))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    contactMessage: {
      findUnique: vi.fn(),
      delete: vi.fn(async () => undefined),
    },
  },
}))

import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit-log"
import { withCsrfProtection } from "@/lib/csrf"
import { DELETE } from "../route"

function signIn(role: string) {
  session.current = { user: { id: "u1", name: "Staff", email: "staff@example.org", role } }
}

function callDelete(id = "msg1") {
  return DELETE(new NextRequest(`http://localhost/api/admin/contact/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  session.current = null
  vi.mocked(prisma.contactMessage.findUnique).mockResolvedValue({
    id: "msg1",
    subject: "Photo removal request",
  } as never)
})

describe("DELETE /api/admin/contact/[id]", () => {
  it("returns 401 with no session and deletes nothing", async () => {
    expect((await callDelete()).status).toBe(401)
    expect(prisma.contactMessage.delete).not.toHaveBeenCalled()
  })

  it.each(["ADMIN", "MODERATOR", "MEMBER"])("returns 403 for %s and deletes nothing", async (role) => {
    signIn(role)
    expect((await callDelete()).status).toBe(403)
    expect(prisma.contactMessage.delete).not.toHaveBeenCalled()
  })

  it("lets a super admin delete, and audits only whether it was a photo removal request", async () => {
    signIn("SUPER_ADMIN")
    const response = await callDelete()
    expect(response.status).toBe(200)
    expect(prisma.contactMessage.delete).toHaveBeenCalledWith({ where: { id: "msg1" } })
    const entry = vi.mocked(logAudit).mock.calls[0][0]
    expect(entry).toMatchObject({ action: "DELETE", entity: "ContactMessage", entityId: "msg1" })
    expect(entry.changes).toEqual({ photoRemoval: true })
  })

  it("never copies a free-text subject into the audit log", async () => {
    signIn("SUPER_ADMIN")
    vi.mocked(prisma.contactMessage.findUnique).mockResolvedValue({
      id: "msg1",
      subject: "Jane Doe 0700 000 000",
    } as never)
    expect((await callDelete()).status).toBe(200)
    const entry = vi.mocked(logAudit).mock.calls[0][0]
    expect(entry.changes).toEqual({ photoRemoval: false })
    expect(JSON.stringify(entry)).not.toContain("Jane")
  })

  it("returns 404 for an unknown id", async () => {
    signIn("SUPER_ADMIN")
    vi.mocked(prisma.contactMessage.findUnique).mockResolvedValue(null)
    expect((await callDelete("nope")).status).toBe(404)
    expect(prisma.contactMessage.delete).not.toHaveBeenCalled()
  })

  it("stops at the CSRF check before anything else", async () => {
    signIn("SUPER_ADMIN")
    vi.mocked(withCsrfProtection).mockReturnValueOnce(
      new Response(null, { status: 403 }) as unknown as ReturnType<typeof withCsrfProtection>,
    )
    expect((await callDelete()).status).toBe(403)
    expect(prisma.contactMessage.findUnique).not.toHaveBeenCalled()
  })
})
