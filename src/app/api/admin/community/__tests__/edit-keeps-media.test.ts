// Editing a post never rewrites its files, so posts made before files moved on
// finalize keep theirs, and no key can be slipped in through an edit.

import { describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const update = vi.hoisted(() => vi.fn(async () => ({ id: "p1", title: "New title" })))
vi.mock("@/lib/prisma", () => ({
  prisma: { communitySubmission: { update, findUnique: vi.fn(async () => ({ id: "p1", title: "Old" })) } },
}))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: () => null }))
vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(async () => ({ authorized: true, user: { id: "u", name: "A", email: "a@b.co", role: "ADMIN" } })),
}))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: vi.fn(() => ({})) }))

import * as route from "../[id]/route"

describe("editing a post", () => {
  it("does not touch its media or cover", async () => {
    const edit = (route as unknown as Record<string, (r: NextRequest, c: object) => Promise<Response>>)
    const handler = edit.PATCH ?? edit.PUT
    const response = await handler(
      new NextRequest("http://localhost/api/admin/community/p1", {
        method: "PATCH",
        body: JSON.stringify({ title: "New title", media: [{ key: "showcase/media/u2/x" }], coverImageUrl: "https://x.test/a" }),
      }),
      { params: Promise.resolve({ id: "p1" }) },
    )
    expect(response.status).toBe(200)
    const [[{ data }]] = update.mock.calls as unknown as [[{ data: object }]]
    expect(data).not.toHaveProperty("media")
    expect(data).not.toHaveProperty("coverImageUrl")
  })
})
