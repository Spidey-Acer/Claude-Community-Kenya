// API-level tests for PATCH /api/admin/blog/[id]: the DRAFT -> PUBLISHED
// transition stamps publishedAt and revalidates the public blog surfaces,
// an already-published post is not restamped, and an unknown id 404s.
// Follows the mocking pattern from
// src/app/api/admin/impact-lab/runs/[id]/__tests__/route.test.ts.

import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

vi.mock("@/lib/prisma", () => ({
  prisma: {
    blogPost: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}))

vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(async () => ({
    authorized: true,
    user: { id: "user-1", name: "Admin", email: "admin@example.com", role: "ADMIN" },
  })),
}))

vi.mock("@/lib/csrf", () => ({
  withCsrfProtection: vi.fn(() => null),
}))

vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}))

import { prisma } from "@/lib/prisma"
import { revalidatePath } from "next/cache"
import { PATCH } from "../route"

/** A minimal DRAFT blogPost row as Prisma would return it. */
function draftPost(over: Record<string, unknown> = {}) {
  return {
    id: "post-1",
    slug: "test-post",
    title: "Test Post",
    status: "DRAFT",
    publishedAt: null,
    ...over,
  }
}

function patchRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/admin/blog/post-1", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  })
}

const params = Promise.resolve({ id: "post-1" })

beforeEach(() => {
  vi.clearAllMocks()
})

describe("PATCH /api/admin/blog/[id] — publish", () => {
  it("sets status: PUBLISHED and stamps publishedAt on DRAFT -> PUBLISHED", async () => {
    vi.mocked(prisma.blogPost.findUnique).mockResolvedValueOnce(draftPost() as never)
    vi.mocked(prisma.blogPost.update).mockResolvedValueOnce(draftPost({ status: "PUBLISHED" }) as never)

    const res = await PATCH(patchRequest({ status: "PUBLISHED" }), { params })
    const json = await res.json()

    expect(res.status).toBe(200)
    expect(json.success).toBe(true)
    const updateArgs = vi.mocked(prisma.blogPost.update).mock.calls[0][0]
    expect(updateArgs.data.status).toBe("PUBLISHED")
    expect(updateArgs.data.publishedAt).toBeInstanceOf(Date)
  })

  it("revalidates /blog, the post's slug page, home and the sitemap", async () => {
    vi.mocked(prisma.blogPost.findUnique).mockResolvedValueOnce(draftPost() as never)
    vi.mocked(prisma.blogPost.update).mockResolvedValueOnce(draftPost({ status: "PUBLISHED" }) as never)

    await PATCH(patchRequest({ status: "PUBLISHED" }), { params })

    expect(revalidatePath).toHaveBeenCalledWith("/blog")
    expect(revalidatePath).toHaveBeenCalledWith("/blog/test-post")
    expect(revalidatePath).toHaveBeenCalledWith("/")
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml")
  })

  it("does not restamp publishedAt when patching an already-published post", async () => {
    vi.mocked(prisma.blogPost.findUnique).mockResolvedValueOnce(
      draftPost({ status: "PUBLISHED", publishedAt: new Date("2026-08-01T00:00:00.000Z") }) as never
    )
    vi.mocked(prisma.blogPost.update).mockResolvedValueOnce(
      draftPost({ status: "PUBLISHED", featured: true }) as never
    )

    await PATCH(patchRequest({ featured: true }), { params })

    const updateArgs = vi.mocked(prisma.blogPost.update).mock.calls[0][0]
    expect(updateArgs.data).not.toHaveProperty("publishedAt")
  })

  it("404s when the post does not exist", async () => {
    vi.mocked(prisma.blogPost.findUnique).mockResolvedValueOnce(null)

    const res = await PATCH(patchRequest({ status: "PUBLISHED" }), { params })

    expect(res.status).toBe(404)
    expect(prisma.blogPost.update).not.toHaveBeenCalled()
  })
})
