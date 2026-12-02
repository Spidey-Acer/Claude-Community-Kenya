// API-level tests for PATCH/DELETE /api/admin/partners/[id]. RBAC, CSRF and
// audit-log mocks follow src/app/api/admin/impact-lab/judging/__tests__.

import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest, NextResponse } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    impactLabPartnerApplication: { findUnique: vi.fn(), update: vi.fn(), deleteMany: vi.fn() },
  },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/rbac", () => ({ checkApiPermission: vi.fn() }))

import { prisma } from "@/lib/prisma"
import { checkApiPermission } from "@/lib/rbac"
import { logAudit } from "@/lib/audit-log"
import { PATCH, DELETE } from "../route"

const ADMIN = { id: "u1", name: "Admin", email: "admin@example.org", role: "ADMIN" as const }
const params = (id = "app-1") => ({ params: Promise.resolve({ id }) })

function request(method: string, body?: unknown): NextRequest {
  return new NextRequest("http://localhost/api/admin/partners/app-1", {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(checkApiPermission).mockResolvedValue({ authorized: true, user: ADMIN })
  vi.mocked(prisma.impactLabPartnerApplication.findUnique).mockResolvedValue({ id: "app-1", status: "NEW" } as never)
  vi.mocked(prisma.impactLabPartnerApplication.update).mockImplementation((async (args: { data: object }) => ({
    id: "app-1",
    ...args.data,
  })) as never)
})

describe("PATCH /api/admin/partners/[id]", () => {
  it("refuses callers without the partners permission", async () => {
    vi.mocked(checkApiPermission).mockResolvedValueOnce({
      authorized: false,
      response: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }),
    })
    const response = await PATCH(request("PATCH", { status: "LOCKED" }), params())
    expect(response.status).toBe(403)
    expect(checkApiPermission).toHaveBeenCalledWith("partners", "edit")
    expect(prisma.impactLabPartnerApplication.update).not.toHaveBeenCalled()
  })

  it("locks an application in and records who did it", async () => {
    const response = await PATCH(request("PATCH", { status: "LOCKED" }), params())
    expect(response.status).toBe(200)
    const args = vi.mocked(prisma.impactLabPartnerApplication.update).mock.calls[0][0] as {
      data: Record<string, unknown>
    }
    expect(args.data).toMatchObject({ status: "LOCKED", reviewedBy: "Admin" })
    expect(args.data.reviewedAt).toBeInstanceOf(Date)
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ changes: { status: { from: "NEW", to: "LOCKED" } } })
    )
  })

  it("saves notes alone without touching the review stamp, and clears empty notes", async () => {
    await PATCH(request("PATCH", { adminNotes: "" }), params())
    const args = vi.mocked(prisma.impactLabPartnerApplication.update).mock.calls[0][0] as {
      data: Record<string, unknown>
    }
    expect(args.data).toEqual({ adminNotes: null })
  })

  it("rejects an unknown status", async () => {
    const response = await PATCH(request("PATCH", { status: "APPROVED" }), params())
    expect(response.status).toBe(400)
  })

  it("returns 404 for a missing application", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.findUnique).mockResolvedValueOnce(null)
    const response = await PATCH(request("PATCH", { status: "SHORTLISTED" }), params("missing"))
    expect(response.status).toBe(404)
  })
})

describe("DELETE /api/admin/partners/[id]", () => {
  it("needs the delete permission", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.deleteMany).mockResolvedValue({ count: 1 } as never)
    const response = await DELETE(request("DELETE"), params())
    expect(response.status).toBe(200)
    expect(checkApiPermission).toHaveBeenCalledWith("partners", "delete")
  })

  it("returns 404 when nothing was deleted", async () => {
    vi.mocked(prisma.impactLabPartnerApplication.deleteMany).mockResolvedValue({ count: 0 } as never)
    const response = await DELETE(request("DELETE"), params())
    expect(response.status).toBe(404)
    expect(logAudit).not.toHaveBeenCalled()
  })
})
