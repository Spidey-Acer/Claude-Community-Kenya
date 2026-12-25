// Holds what the blog routes save, audit and refresh. Real rbac, CSRF,
// sanitising, slugs and audit writer; only the session and database are mocked.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"

const db = vi.hoisted(() => ({
  blogPost: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  auditLog: { create: vi.fn() },
}))

vi.mock("@/auth", () => ({
  auth: async () => ({ user: { id: "u1", name: "Staff", email: "staff@example.org", role: "ADMIN" } }),
}))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock("@/lib/prisma", () => ({ prisma: db }))

import { revalidatePath, revalidateTag } from "next/cache"
import { generateCsrfToken } from "@/lib/csrf"
import { POST } from "../route"
import { DELETE, PATCH } from "../[id]/route"

const context = { params: Promise.resolve({ id: "post-1" }) }

function request(method: string, body?: unknown) {
  return new NextRequest("http://localhost/api/admin/blog", {
    method,
    headers: { "content-type": "application/json", "x-csrf-token": generateCsrfToken(), "user-agent": "vitest" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const post = {
  title: " <b>Community</b>   notes ",
  excerpt: " A <i>short</i>  summary of it. ",
  content: "First paragraph of the notes.\r\n\r\n\r\n\r\n<script>x()</script>Second paragraph, long enough.",
  author: " Community ",
  tags: [" <b>meetup</b> "],
}

const audit = () => db.auditLog.create.mock.calls[0][0].data

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ now: new Date("2026-12-25T00:00:00.000Z") })
  db.blogPost.create.mockImplementation(async ({ data }) => ({ id: "post-1", ...data }))
  db.blogPost.update.mockImplementation(async ({ data }) => ({ id: "post-1", ...data }))
  db.blogPost.findUnique.mockResolvedValue({ id: "post-1", title: "Old title", status: "DRAFT" })
  db.auditLog.create.mockResolvedValue({})
})
afterEach(() => {
  vi.useRealTimers()
  expect(revalidatePath).not.toHaveBeenCalled()
  expect(revalidateTag).not.toHaveBeenCalled()
})

describe("create", () => {
  it("saves a cleaned draft with a slug and author, and audits the title", async () => {
    expect((await POST(request("POST", post))).status).toBe(201)
    expect(db.blogPost.create.mock.calls[0][0].data).toEqual({
      title: "Community notes",
      excerpt: "A short summary of it.",
      content: "First paragraph of the notes.\n\nSecond paragraph, long enough.",
      author: "Community",
      tags: ["meetup"],
      status: "DRAFT",
      featured: false,
      slug: `community-notes-${Date.now().toString(36)}`,
      authorId: "u1",
      publishedAt: null,
    })
    expect(audit()).toMatchObject({
      userId: "u1", action: "CREATE", entity: "BlogPost", entityId: "post-1",
      changes: { title: "Community notes" }, userAgent: "vitest",
    })
  })

  it("saves and audits a well-formed title and tags", async () => {
    await POST(request("POST", { ...post, title: "Notes \uD800", tags: ["\uDC00x"] }))
    expect(db.blogPost.create.mock.calls[0][0].data).toMatchObject({ title: "Notes \uFFFD", tags: ["\uFFFDx"] })
    expect(audit().changes).toEqual({ title: "Notes \uFFFD" })
  })

  it("dates a post created as published, and audits it as CREATE", async () => {
    await POST(request("POST", { ...post, status: "PUBLISHED" }))
    expect(db.blogPost.create.mock.calls[0][0].data.publishedAt).toEqual(new Date())
    expect(audit().action).toBe("CREATE")
  })
})

describe("update and publish", () => {
  it.each([
    ["DRAFT", "PUBLISHED", true, "PUBLISH"],
    ["PUBLISHED", "PUBLISHED", false, "PUBLISH"],
    ["PUBLISHED", "DRAFT", false, "UPDATE"],
    ["DRAFT", undefined, false, "UPDATE"],
  ])("from %s with status %s: new date %s, audit %s", async (before, status, dated, action) => {
    db.blogPost.findUnique.mockResolvedValueOnce({ id: "post-1", status: before })
    const response = await PATCH(request("PATCH", { title: " <b>New</b> title ", status }), context)
    expect(response.status).toBe(200)
    expect(db.blogPost.update).toHaveBeenCalledWith({
      where: { id: "post-1" },
      data: {
        title: "New title",
        ...(status ? { status } : {}),
        ...(dated ? { publishedAt: new Date() } : {}),
      },
    })
    expect(audit()).toMatchObject({ action, entity: "BlogPost", entityId: "post-1" })
    expect(audit().changes).toEqual({
      title: { old: null, new: "New title" },
      ...(status && status !== before ? { status: { old: before, new: status } } : {}),
      ...(dated ? { publishedAt: { old: null, new: new Date().toISOString() } } : {}),
    })
  })

  it.each([
    ["title", "<b></b><i></i>"],
    ["excerpt", "<p></p><br/><br/>"],
    ["content", "<p></p>".repeat(10)],
    ["content", "<p>" + " ".repeat(60) + "</p>"],
  ])("refuses a %s that cleans down too short: %j", async (field, value) => {
    for (const response of [
      await PATCH(request("PATCH", { [field]: value }), context),
      await POST(request("POST", { ...post, [field]: value })),
    ]) {
      expect(response.status).toBe(400)
      const body = await response.json()
      expect(body.error).toBe("Validation failed")
      expect(body.details).toMatchObject([{ code: "too_small", path: [field] }])
    }
    expect(db.blogPost.update).not.toHaveBeenCalled()
    expect(db.blogPost.create).not.toHaveBeenCalled()
  })

  it("answers 404 for an unknown post", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce(null)
    const response = await PATCH(request("PATCH", { featured: true }), context)
    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ success: false, error: "Not found" })
    expect(db.blogPost.update).not.toHaveBeenCalled()
  })
})

describe("delete", () => {
  it("deletes once and audits the old title", async () => {
    const response = await DELETE(request("DELETE"), context)
    expect(await response.json()).toEqual({ success: true, message: "Post deleted" })
    expect(db.blogPost.delete).toHaveBeenCalledExactlyOnceWith({ where: { id: "post-1" } })
    expect(audit()).toMatchObject({ action: "DELETE", entity: "BlogPost", entityId: "post-1", changes: { title: "Old title" } })
  })

  it("answers 404 for an unknown post", async () => {
    db.blogPost.findUnique.mockResolvedValueOnce(null)
    expect((await DELETE(request("DELETE"), context)).status).toBe(404)
    expect(db.blogPost.delete).not.toHaveBeenCalled()
    expect(db.auditLog.create).not.toHaveBeenCalled()
  })
})
