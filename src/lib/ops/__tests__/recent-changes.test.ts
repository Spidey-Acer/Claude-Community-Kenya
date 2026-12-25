import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: { auditLog: { findMany: vi.fn() } } }))

import { prisma } from "@/lib/prisma"
import { getRecentChanges, redactChanges } from "../recent-changes"

const entry = (id: string, over = {}) => ({
  id, createdAt: new Date("2026-12-25T01:00:00Z"), userId: "u1", userName: "Org Person",
  action: "UPDATE", entity: "User", entityId: "cku123", changes: null, ...over,
})

beforeEach(() => {
  vi.mocked(prisma.auditLog.findMany).mockResolvedValue([] as never)
})
afterEach(() => vi.clearAllMocks())

describe("redactChanges", () => {
  it("shows safe values and names the rest", () => {
    expect(
      redactChanges({
        role: { from: "MEMBER", to: "ADMIN" }, active: false, email: "jane@example.com", firstName: "Jane",
        password: "Reset by admin", count: 4, fields: ["title", "venue"], judges: ["Jane Doe"],
        move: { participantId: "ckp1", toTeamId: "ckt2" }, adminNotes: "she said", phone: 254712345678,
      }),
    ).toEqual([
      { field: "role", from: "MEMBER", to: "ADMIN" },
      { field: "active", value: false },
      { field: "email", hidden: true },
      { field: "firstName", hidden: true },
      { field: "password", hidden: true },
      { field: "count", value: 4 },
      { field: "fields", value: ["title", "venue"] },
      { field: "judges", hidden: true },
      { field: "move.participantId", value: "ckp1" },
      { field: "move.toTeamId", value: "ckt2" },
      { field: "adminNotes", hidden: true },
      { field: "phone", hidden: true },
    ])
  })

  it("hides a safe-looking field that carries contact details, and odd keys", () => {
    expect(redactChanges({ title: "Ask jane@example.com", status: "call 0712 345 678", "jane@example.com": true })).toEqual([
      { field: "title", hidden: true },
      { field: "status", hidden: true },
      { field: "(hidden)", hidden: true },
    ])
  })

  it("is empty for no changes", () => {
    expect(redactChanges(null)).toEqual([])
  })
})

describe("getRecentChanges", () => {
  it("never selects the address, browser or email of the person", async () => {
    await getRecentChanges({})
    const { select, orderBy, take } = vi.mocked(prisma.auditLog.findMany).mock.calls[0][0]!
    expect(Object.keys(select!).sort()).toEqual(["action", "changes", "createdAt", "entity", "entityId", "id", "userId", "userName"])
    expect(orderBy).toEqual([{ createdAt: "desc" }, { id: "desc" }])
    expect(take).toBe(51)
  })

  it("applies the filters and the cursor", async () => {
    await getRecentChanges({ person: "Org", kind: "Event", from: new Date("2026-12-01Z"), to: new Date("2026-12-02Z"), cursor: "abc", limit: 10 })
    expect(vi.mocked(prisma.auditLog.findMany).mock.calls[0][0]).toMatchObject({
      where: {
        entity: "Event",
        createdAt: { gte: new Date("2026-12-01Z"), lte: new Date("2026-12-02Z") },
        OR: [{ userId: "Org" }, { userName: { contains: "Org", mode: "insensitive" } }],
      },
      cursor: { id: "abc" }, skip: 1, take: 11,
    })
  })

  it("returns a next cursor only when there is more, and hides an email used as a name or id", async () => {
    vi.mocked(prisma.auditLog.findMany).mockResolvedValue([
      entry("a", { userName: "jane@example.com", entityId: "jane@example.com" }),
      entry("b"),
    ] as never)
    const page = await getRecentChanges({ limit: 1 })
    expect(page.nextCursor).toBe("a")
    expect(page.items).toEqual([
      { id: "a", at: "2026-12-25T01:00:00.000Z", person: { id: "u1", name: null }, action: "UPDATE", kind: "User", recordId: null, changes: [] },
    ])
    expect((await getRecentChanges({ limit: 2 })).nextCursor).toBeNull()
  })
})
