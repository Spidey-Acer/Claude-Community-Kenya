// DELETE /api/admin/photos/[id] leaves an audit entry with the photo id only.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const session = vi.hoisted(() => ({ current: null as null | { user: Record<string, string> } }))

vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.current) }))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/supabase", () => ({ deleteImage: vi.fn(async () => undefined) }))
vi.mock("@/lib/gallery/r2", () => ({
  deleteObject: vi.fn(async () => undefined),
  deletePhotoObjects: vi.fn(async () => undefined),
}))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    meetupPhoto: { findUnique: vi.fn(), delete: vi.fn(async () => undefined) },
    event: { findUnique: vi.fn(async () => null), update: vi.fn() },
  },
}))

import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit-log"
import { DELETE } from "../route"

function callDelete(id = "p1") {
  return DELETE(new NextRequest(`http://localhost/api/admin/photos/${id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  session.current = null
  vi.mocked(prisma.meetupPhoto.findUnique).mockResolvedValue({
    url: "https://cdn.example/p1.webp",
    storageKey: null,
    originalExt: null,
    eventId: null,
  } as never)
})

describe("DELETE /api/admin/photos/[id]", () => {
  it("audits the delete by id, with no caption or photographer", async () => {
    session.current = { user: { id: "u1", name: "Staff", email: "staff@example.org", role: "ADMIN" } }
    expect((await callDelete()).status).toBe(200)
    expect(prisma.meetupPhoto.delete).toHaveBeenCalledWith({ where: { id: "p1" } })
    const entry = vi.mocked(logAudit).mock.calls[0][0]
    expect(entry).toMatchObject({ userId: "u1", action: "DELETE", entity: "MeetupPhoto", entityId: "p1" })
    expect(entry.changes).toBeUndefined()
  })

  it("does not delete or audit for a moderator", async () => {
    session.current = { user: { id: "u2", name: "Mod", email: "mod@example.org", role: "MODERATOR" } }
    expect((await callDelete()).status).toBe(403)
    expect(prisma.meetupPhoto.delete).not.toHaveBeenCalled()
    expect(logAudit).not.toHaveBeenCalled()
  })
})
