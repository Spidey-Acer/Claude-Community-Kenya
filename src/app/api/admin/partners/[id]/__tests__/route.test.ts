// PATCH/DELETE /api/admin/partners/[id]. The real checkApiPermission and rbac
// table run; only the session, request headers, CSRF, Prisma and the audit
// log are mocked (pattern: src/app/api/admin/contact/[id]/__tests__).

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest, NextResponse } from "next/server"

const session = vi.hoisted(() => ({ current: null as null | { user: Record<string, string> } }))
const requestHeaders = vi.hoisted(() => ({ current: new Headers() }))

vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.current) }))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => requestHeaders.current) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabPartnerApplication: { findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  },
}))

import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit-log"
import { withCsrfProtection } from "@/lib/csrf"
import { DELETE, PATCH } from "../route"

const table = prisma.impactLabPartnerApplication

function signIn(role: string) {
  session.current = { user: { id: "u1", name: "Staff Member", email: "staff@example.org", role } }
}

const params = (id = "app-1") => ({ params: Promise.resolve({ id }) })

function call(method: "PATCH" | "DELETE", body?: unknown, id = "app-1") {
  const request = new NextRequest(`http://localhost/api/admin/partners/${id}`, {
    method,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
  return method === "PATCH" ? PATCH(request, params(id)) : DELETE(request, params(id))
}

beforeEach(() => {
  vi.clearAllMocks()
  session.current = null
  requestHeaders.current = new Headers()
  vi.mocked(table.findUnique).mockResolvedValue({ id: "app-1", status: "NEW" } as never)
  vi.mocked(table.update).mockImplementation((async (args: { data: object }) => ({ id: "app-1", ...args.data })) as never)
  vi.mocked(table.deleteMany).mockResolvedValue({ count: 1 } as never)
})

describe("PATCH /api/admin/partners/[id] access", () => {
  it("returns 401 with no session", async () => {
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(401)
    expect(table.update).not.toHaveBeenCalled()
  })

  it.each(["MODERATOR", "MEMBER"])("returns 403 for %s", async (role) => {
    signIn(role)
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(403)
    expect(table.update).not.toHaveBeenCalled()
  })

  it("returns 401 for the service token path with a wrong token, and 403 for a right one", async () => {
    requestHeaders.current = new Headers({ authorization: "Bearer not-the-token" })
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(401)
    vi.stubEnv("CCK_SERVICE_TOKEN", "a".repeat(64))
    requestHeaders.current = new Headers({ authorization: `Bearer ${"a".repeat(64)}` })
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(403)
    vi.unstubAllEnvs()
    expect(table.update).not.toHaveBeenCalled()
  })

  it.each(["ADMIN", "SUPER_ADMIN"])("lets %s change the status", async (role) => {
    signIn(role)
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(200)
  })

  it("checks CSRF before anything else", async () => {
    signIn("ADMIN")
    vi.mocked(withCsrfProtection).mockReturnValueOnce(NextResponse.json({ error: "csrf" }, { status: 403 }))
    expect((await call("PATCH", { status: "CONTACTED" })).status).toBe(403)
    expect(table.findUnique).not.toHaveBeenCalled()
  })
})

describe("PATCH /api/admin/partners/[id] behaviour", () => {
  beforeEach(() => signIn("ADMIN"))

  it("stamps who changed the status and when, and audits the status change only", async () => {
    await call("PATCH", { status: "ACCEPTED", adminNotes: "Phone 0700 000 000, call Tuesday" })
    const { data } = vi.mocked(table.update).mock.calls[0][0] as { data: Record<string, unknown> }
    expect(data).toMatchObject({ status: "ACCEPTED", statusChangedBy: "Staff Member" })
    expect(data.statusChangedAt).toBeInstanceOf(Date)
    expect(logAudit).toHaveBeenCalledTimes(1)
    const entry = vi.mocked(logAudit).mock.calls[0][0]
    expect(entry).toMatchObject({ action: "UPDATE", entity: "ImpactLabPartnerApplication", entityId: "app-1" })
    expect(entry.changes).toEqual({ status: { from: "NEW", to: "ACCEPTED" } })
    expect(JSON.stringify(entry)).not.toContain("0700")
  })

  it("saves notes alone without a status stamp or an audit entry, and clears empty notes", async () => {
    await call("PATCH", { adminNotes: "" })
    const { data } = vi.mocked(table.update).mock.calls[0][0] as { data: Record<string, unknown> }
    expect(data).toEqual({ adminNotes: null })
    expect(logAudit).not.toHaveBeenCalled()
  })

  it("does not restamp when the status is unchanged", async () => {
    await call("PATCH", { status: "NEW" })
    const { data } = vi.mocked(table.update).mock.calls[0][0] as { data: Record<string, unknown> }
    expect(data).not.toHaveProperty("statusChangedAt")
    expect(logAudit).not.toHaveBeenCalled()
  })

  it("returns 400 for an unknown status, an unknown key or a bad body", async () => {
    expect((await call("PATCH", { status: "LOCKED" })).status).toBe(400)
    expect((await call("PATCH", { status: "NEW", email: "x@example.org" })).status).toBe(400)
    expect((await call("PATCH", "nope")).status).toBe(400)
    expect(table.update).not.toHaveBeenCalled()
  })

  it("returns 404 for a missing application", async () => {
    vi.mocked(table.findUnique).mockResolvedValueOnce(null)
    expect((await call("PATCH", { status: "CONTACTED" }, "missing")).status).toBe(404)
  })

  it("returns 500 with a fixed message when the update fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.mocked(table.update).mockRejectedValueOnce(new Error("db down"))
    const response = await call("PATCH", { status: "CONTACTED" })
    expect(response.status).toBe(500)
    expect((await response.json()).error).toBe("Could not save. Please try again.")
  })
})

describe("DELETE /api/admin/partners/[id]", () => {
  it("returns 401 with no session", async () => {
    expect((await call("DELETE")).status).toBe(401)
    expect(table.deleteMany).not.toHaveBeenCalled()
  })

  it.each(["ADMIN", "MODERATOR", "MEMBER"])("returns 403 for %s", async (role) => {
    signIn(role)
    expect((await call("DELETE")).status).toBe(403)
    expect(table.deleteMany).not.toHaveBeenCalled()
  })

  it("lets a super admin delete, and audits without any content", async () => {
    signIn("SUPER_ADMIN")
    expect((await call("DELETE")).status).toBe(200)
    expect(table.deleteMany).toHaveBeenCalledWith({ where: { id: "app-1" } })
    const entry = vi.mocked(logAudit).mock.calls[0][0]
    expect(entry).toMatchObject({ action: "DELETE", entity: "ImpactLabPartnerApplication", entityId: "app-1" })
    expect(entry.changes).toBeUndefined()
  })

  it("returns 404 when nothing was deleted", async () => {
    signIn("SUPER_ADMIN")
    vi.mocked(table.deleteMany).mockResolvedValueOnce({ count: 0 } as never)
    expect((await call("DELETE")).status).toBe(404)
    expect(logAudit).not.toHaveBeenCalled()
  })

  it("returns 500 when the delete fails", async () => {
    signIn("SUPER_ADMIN")
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    vi.mocked(table.deleteMany).mockRejectedValueOnce(new Error("db down"))
    expect((await call("DELETE")).status).toBe(500)
    expect(logAudit).not.toHaveBeenCalled()
  })
})
