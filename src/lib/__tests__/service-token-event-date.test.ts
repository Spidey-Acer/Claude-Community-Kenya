// The guest purge follows Event.date, so moving a date can delete guest rows.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { NextRequest } from "next/server"

const TOKEN = "a".repeat(64)
const STORED = "2026-12-31T15:00:00.000Z"
const headersMock = vi.hoisted(() => vi.fn())

vi.mock("@/auth", () => ({
  auth: vi.fn(async () => ({ user: { id: "u1", name: "Org", email: "o@example.com", role: "ADMIN" } })),
}))
vi.mock("next/headers", () => ({ headers: headersMock }))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn(() => ({})) }))
vi.mock("@/lib/prisma", () => ({
  prisma: { event: { findUnique: vi.fn(), update: vi.fn() }, eventGuest: { count: vi.fn() } },
}))

import { prisma } from "@/lib/prisma"
import { generateCsrfToken } from "@/lib/csrf"
import { PATCH } from "@/app/api/admin/events/[id]/route"

function send(body: unknown, asKey = true) {
  const headers: Record<string, string> = asKey
    ? { authorization: `Bearer ${TOKEN}` }
    : { "x-csrf-token": generateCsrfToken() }
  headersMock.mockResolvedValue(new Headers(headers))
  const request = new NextRequest("http://localhost/api/admin/events/evt-1", {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  })
  return PATCH(request, { params: Promise.resolve({ id: "evt-1" }) })
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.CCK_SERVICE_TOKEN = TOKEN
  vi.mocked(prisma.event.findUnique).mockResolvedValue({ id: "evt-1", date: new Date(STORED) } as never)
  vi.mocked(prisma.event.update).mockResolvedValue({ id: "evt-1" } as never)
  vi.mocked(prisma.eventGuest.count).mockResolvedValue(4)
})

afterEach(() => {
  delete process.env.CCK_SERVICE_TOKEN
})

describe("moving an event date with the service key", () => {
  it.each(["2026-01-01T15:00:00.000Z", "2027-01-31T15:00:00.000Z"])(
    "is refused on an event with guests (%s)",
    async (date) => {
      const response = await send({ date })
      expect(response.status).toBe(403)
      expect((await response.json()).error).toContain("in the admin")
      expect(prisma.eventGuest.count).toHaveBeenCalledWith({ where: { eventId: "evt-1" } })
      expect(prisma.event.update).not.toHaveBeenCalled()
    },
  )

  it("is refused when the guest count cannot be read", async () => {
    vi.mocked(prisma.eventGuest.count).mockRejectedValue(new Error("down"))
    expect((await send({ date: "2026-01-01T15:00:00.000Z" })).status).toBe(403)
    expect(prisma.event.update).not.toHaveBeenCalled()
  })

  it.each([STORED, "2026-12-31T15:00:00Z"])("accepts the same date sent again (%s)", async (date) => {
    expect((await send({ date })).status).toBe(200)
  })

  it("accepts other edits on an event with guests", async () => {
    expect((await send({ venue: "Hall B" })).status).toBe(200)
  })

  it("may move an event that has no guests", async () => {
    vi.mocked(prisma.eventGuest.count).mockResolvedValue(0)
    expect((await send({ date: "2027-01-31T15:00:00.000Z" })).status).toBe(200)
  })

  it("leaves a signed-in admin free to move it", async () => {
    expect((await send({ date: "2027-01-31T15:00:00.000Z" }, false)).status).toBe(200)
  })
})
