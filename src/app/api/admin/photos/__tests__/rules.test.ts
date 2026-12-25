// Holds what the photo routes save and clean up. Real rbac, CSRF and
// sanitising; the session, database, storage and audit writer are mocked.

import { beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => ({
  meetupPhoto: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  event: { findUnique: vi.fn(), update: vi.fn() },
}))

vi.mock("@/auth", () => ({
  auth: async () => ({ user: { id: "u1", name: "Staff", email: "staff@example.org", role: "ADMIN" } }),
}))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock("@/lib/supabase", () => ({ deleteImage: vi.fn(async () => undefined) }))
vi.mock("@/lib/gallery/r2", () => ({
  deleteObject: vi.fn(async () => undefined),
  deletePhotoObjects: vi.fn(async () => undefined),
}))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: () => ({}) }))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { revalidatePath } from "next/cache"
import { logAudit } from "@/lib/audit-log"
import { deleteImage } from "@/lib/supabase"
import { deleteObject, deletePhotoObjects } from "@/lib/gallery/r2"
import { generateCsrfToken } from "@/lib/csrf"
import { POST } from "../route"
import { DELETE, PATCH } from "../[id]/route"

const context = { params: Promise.resolve({ id: "p1" }) }

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/admin/photos", {
    method,
    headers: { "content-type": "application/json", "x-csrf-token": generateCsrfToken() },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  db.meetupPhoto.create.mockImplementation(async ({ data }) => ({ id: "p1", ...data }))
  db.meetupPhoto.update.mockImplementation(async ({ data }) => ({ id: "p1", ...data }))
})

describe("create and update", () => {
  it("creates from cleaned values, with no audit entry and no refresh", async () => {
    const response = await POST(
      request("POST", { url: "https://cdn.example/a.jpg", alt: " <b>Room</b> ", photographer: " A  B ", takenAt: "2026-12-25T00:00:00.000Z" }),
    )
    expect(response.status).toBe(201)
    expect(db.meetupPhoto.create).toHaveBeenCalledWith({
      data: {
        url: "https://cdn.example/a.jpg",
        thumbnailUrl: null,
        alt: "Room",
        caption: null,
        photographer: "A B",
        featured: false,
        order: 0,
        takenAt: new Date("2026-12-25T00:00:00.000Z"),
      },
    })
    expect(logAudit).not.toHaveBeenCalled()
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("changes only the fields a partial update sends", async () => {
    expect((await PATCH(request("PATCH", { featured: true }), context)).status).toBe(200)
    expect(db.meetupPhoto.update.mock.calls[0][0].data).toStrictEqual({ featured: true })
    expect(logAudit).not.toHaveBeenCalled()
  })

  it.each([null, ""])("clears the fields sent as %j", async (empty) => {
    const cleared = { thumbnailUrl: empty, alt: empty, caption: empty, photographer: empty, takenAt: empty }
    expect((await PATCH(request("PATCH", cleared), context)).status).toBe(200)
    expect(db.meetupPhoto.update.mock.calls[0][0].data).toStrictEqual({
      thumbnailUrl: null, alt: null, caption: null, photographer: null, takenAt: null,
    })
  })

  it("saves well-formed text", async () => {
    await PATCH(request("PATCH", { caption: "Room \uD800" }), context)
    expect(db.meetupPhoto.update.mock.calls[0][0].data).toStrictEqual({ caption: "Room \uFFFD" })
  })

  // The body PhotoEditForm sends once a person has emptied its fields.
  it("clears what a person empties in the edit form, and keeps the thumbnail it never sends", async () => {
    const form = { caption: null, alt: null, photographer: null, eventId: "evt-1", featured: false, order: 0, takenAt: null }
    expect((await PATCH(request("PATCH", form), context)).status).toBe(200)
    expect(db.meetupPhoto.update.mock.calls[0][0].data).toStrictEqual(form)
  })
})

describe("delete", () => {
  const row = { url: "", storageKey: "events/x/p1", originalExt: "jpg", eventId: "evt-1" }

  it("removes the objects, the row and the album zip", async () => {
    db.meetupPhoto.findUnique.mockResolvedValueOnce(row)
    db.event.findUnique.mockResolvedValueOnce({ bundleKey: "zips/x.zip" })
    const response = await DELETE(request("DELETE"), context)
    expect(await response.json()).toEqual({ success: true })
    expect(deletePhotoObjects).toHaveBeenCalledWith("events/x/p1", "jpg")
    expect(deleteImage).not.toHaveBeenCalled()
    expect(db.meetupPhoto.delete).toHaveBeenCalledWith({ where: { id: "p1" } })
    expect(deleteObject).toHaveBeenCalledWith("zips/x.zip")
    expect(db.event.update).toHaveBeenCalledWith({
      where: { id: "evt-1" },
      data: { bundleKey: null, bundleBytes: null, bundleGeneratedAt: null },
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("still deletes the row when storage cleanup fails", async () => {
    vi.spyOn(process.stderr, "write").mockImplementationOnce(() => true)
    db.meetupPhoto.findUnique.mockResolvedValueOnce({ ...row, storageKey: null, url: "https://cdn.example/a.jpg" })
    vi.mocked(deleteImage).mockRejectedValueOnce(new Error("down"))
    expect((await DELETE(request("DELETE"), context)).status).toBe(200)
    expect(db.meetupPhoto.delete).toHaveBeenCalled()
    expect(db.event.update).not.toHaveBeenCalled()
  })

  it("answers 404 for an unknown photo", async () => {
    db.meetupPhoto.findUnique.mockResolvedValueOnce(null)
    expect((await DELETE(request("DELETE"), context)).status).toBe(404)
    expect(db.meetupPhoto.delete).not.toHaveBeenCalled()
    expect(logAudit).not.toHaveBeenCalled()
  })
})
