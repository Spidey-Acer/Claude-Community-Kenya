import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest } from "next/server"
import { generateCsrfToken } from "@/lib/csrf"
import { POST } from "../route"
import { PATCH } from "../[id]/route"

// Exercise the real CSRF, permission checks and Zod schemas without a database.
const { session, blogPost } = vi.hoisted(() => ({
  session: { user: { id: "admin-1", role: "ADMIN" } },
  blogPost: {
    findUnique: vi.fn(async () => ({ id: "post-1", status: "DRAFT" })),
    create: vi.fn(async ({ data }) => ({ id: "post-1", ...data })),
    update: vi.fn(async ({ data }) => ({ id: "post-1", ...data })),
  },
}))

vi.mock("@/auth", () => ({ auth: async () => session }))
vi.mock("next/headers", () => ({ headers: async () => new Headers() }))
vi.mock("@/lib/prisma", () => ({ prisma: { blogPost } }))
vi.mock("@/lib/audit-log", () => ({ logAudit: vi.fn(), getRequestMetadata: () => ({}) }))

const project = "https://example.supabase.co"
const bucket = "/storage/v1/object/public/cck-bucket"
const uploaded = `${project}${bucket}/blog/123-event.jpg`
const local = "/images/cck-logo.webp"
const draft = {
  title: "Community notes",
  excerpt: "A short summary of the meetup.",
  content: "Here are the notes and highlights from our community meetup.",
  author: "Community",
  tags: ["meetup"],
}

function write(method: "POST" | "PATCH", fields: Record<string, unknown>, token = generateCsrfToken()) {
  const create = method === "POST"
  const request = new NextRequest(`http://localhost/api/admin/blog${create ? "" : "/post-1"}`, {
    method,
    headers: { "content-type": "application/json", "x-csrf-token": token },
    body: JSON.stringify(create ? { ...draft, ...fields } : fields),
  })
  return create ? POST(request) : PATCH(request, { params: Promise.resolve({ id: "post-1" }) })
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", project)
  session.user.role = "ADMIN"
})
afterEach(() => { vi.unstubAllEnvs() })

describe.each(["POST", "PATCH"] as const)("%s blog cover", (method) => {
  it.each(["MEMBER", "MODERATOR"])("returns 403 for %s even with valid CSRF", async (role) => {
    session.user.role = role
    const response = await write(method, { coverImage: uploaded })
    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: "Forbidden" })
    expect(blogPost.create).not.toHaveBeenCalled()
    expect(blogPost.update).not.toHaveBeenCalled()
  })

  it("requires CSRF for a signed-in admin", async () => {
    expect((await write(method, { coverImage: uploaded }, "")).status).toBe(403)
    expect(blogPost.create).not.toHaveBeenCalled()
    expect(blogPost.update).not.toHaveBeenCalled()
  })

  it.each([
    "https://outside.example/cover.jpg",
    `https://other.supabase.co${bucket}/blog/cover.png`,
    `${project}/storage/v1/object/public/another-bucket/blog/cover.jpg`,
    `${project}${bucket}/../other/cover.png`,
    uploaded.replace("https:", "http:"),
    "//outside.example/cover.png",
    "/api/cover.jpg",
    "/images/../api/cover.jpg",
    "/images/%2e%2e/other.jpg",
    "/images/cck-logo.webp?alias=1",
    "data:image/png;base64,AAAA",
  ])("rejects an untrusted or noncanonical cover %s", async (coverImage) => {
    const response = await write(method, { coverImage })
    expect(response.status).toBe(400)
    expect((await response.json()).details[0].path).toEqual(["coverImage"])
    expect(blogPost.create).not.toHaveBeenCalled()
    expect(blogPost.update).not.toHaveBeenCalled()
  })

  it("rejects remote covers if the storage project is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined)
    expect((await write(method, { coverImage: uploaded })).status).toBe(400)
  })

  it.each([uploaded, local])("saves %s", async (coverImage) => {
    const response = await write(method, { coverImage })
    expect(response.status).toBe(method === "POST" ? 201 : 200)
    expect((await response.json()).data.coverImage).toBe(coverImage)
    const save = method === "POST" ? blogPost.create : blogPost.update
    expect(save.mock.calls[0][0].data.coverImage).toBe(coverImage)
  })
})

it("clears a saved cover with null and leaves it alone when omitted", async () => {
  expect((await write("PATCH", { coverImage: uploaded })).status).toBe(200)
  expect((await write("PATCH", { featured: true })).status).toBe(200)
  expect(blogPost.update.mock.calls[1][0].data).not.toHaveProperty("coverImage")
  expect((await write("PATCH", { coverImage: null })).status).toBe(200)
  expect(blogPost.update).toHaveBeenLastCalledWith({ where: { id: "post-1" }, data: { coverImage: null } })
})
