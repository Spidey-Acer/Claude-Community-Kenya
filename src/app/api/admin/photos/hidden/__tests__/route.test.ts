// POST/DELETE /api/admin/photos/hidden: only a signed-in admin (photos:edit)
// may hide or show a site photo. The real checkApiPermission runs; only the
// session, request headers, CSRF, Prisma, the audit log and revalidation are
// mocked.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { NextRequest, NextResponse } from "next/server"

const session = vi.hoisted(() => ({ current: null as null | { user: Record<string, string> } }))

vi.mock("@/auth", () => ({ auth: vi.fn(async () => session.current) }))
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/csrf", () => ({ withCsrfProtection: vi.fn(() => null) }))
vi.mock("@/lib/audit-log", () => ({
  logAudit: vi.fn(async () => undefined),
  getRequestMetadata: vi.fn(() => ({})),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    hiddenPhoto: {
      upsert: vi.fn(async () => undefined),
      deleteMany: vi.fn(async () => ({ count: 1 })),
    },
  },
}))

import { auth } from "@/auth"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit-log"
import { withCsrfProtection } from "@/lib/csrf"
import { FLAG_PHOTOS } from "@/lib/gallery/static-photos"
import { DELETE, POST } from "../route"

const PHOTO = FLAG_PHOTOS[0]
const SERVICE_TOKEN = "a".repeat(64)

function signIn(role: string) {
  session.current = { user: { id: "u1", name: "Staff", email: "staff@example.org", role } }
}

function request(method: "POST" | "DELETE", body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost/api/admin/photos/hidden", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  })
}

const handlers = { POST, DELETE } as const

function expectNoWrite() {
  expect(prisma.hiddenPhoto.upsert).not.toHaveBeenCalled()
  expect(prisma.hiddenPhoto.deleteMany).not.toHaveBeenCalled()
  expect(logAudit).not.toHaveBeenCalled()
  expect(revalidatePath).not.toHaveBeenCalled()
}

beforeEach(() => {
  vi.clearAllMocks()
  session.current = null
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe.each(["POST", "DELETE"] as const)("%s /api/admin/photos/hidden", (method) => {
  const handler = handlers[method]

  it("runs CSRF first: a rejected token stops before any auth or write", async () => {
    signIn("ADMIN")
    vi.mocked(withCsrfProtection).mockReturnValueOnce(
      NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 }),
    )
    expect((await handler(request(method, { src: PHOTO }))).status).toBe(403)
    expect(auth).not.toHaveBeenCalled()
    expectNoWrite()
  })

  it("returns 401 with no session", async () => {
    expect((await handler(request(method, { src: PHOTO }))).status).toBe(401)
    expectNoWrite()
  })

  it.each(["MODERATOR", "MEMBER"])("returns 403 for %s", async (role) => {
    signIn(role)
    expect((await handler(request(method, { src: PHOTO }))).status).toBe(403)
    expectNoWrite()
  })

  it("returns 403 for the service token, even though it holds photos:edit", async () => {
    vi.stubEnv("CCK_SERVICE_TOKEN", SERVICE_TOKEN)
    const res = await handler(request(method, { src: PHOTO }, { authorization: `Bearer ${SERVICE_TOKEN}` }))
    expect(res.status).toBe(403)
    expectNoWrite()
  })

  it("returns 403 for any Bearer header, even alongside an admin session", async () => {
    signIn("ADMIN")
    const res = await handler(request(method, { src: PHOTO }, { authorization: "Bearer whatever" }))
    expect(res.status).toBe(403)
    expectNoWrite()
  })

  it.each([
    { src: "/images/community/not-a-photo.webp" },
    { src: "https://evil.example/x.webp" },
    { src: 42 },
    {},
  ])("returns 400 for a path outside the registry: %j", async (body) => {
    signIn("ADMIN")
    expect((await handler(request(method, body))).status).toBe(400)
    expectNoWrite()
  })

  it.each(["ADMIN", "SUPER_ADMIN"])("lets %s change it, audited and revalidated", async (role) => {
    signIn(role)
    const res = await handler(request(method, { src: PHOTO }))
    expect(res.status).toBe(200)
    const hidden = method === "POST"
    expect(await res.json()).toEqual({ success: true, hidden })
    if (hidden) {
      expect(prisma.hiddenPhoto.upsert).toHaveBeenCalledWith({
        where: { src: PHOTO },
        create: { src: PHOTO },
        update: {},
      })
    } else {
      expect(prisma.hiddenPhoto.deleteMany).toHaveBeenCalledWith({ where: { src: PHOTO } })
    }
    expect(vi.mocked(logAudit).mock.calls[0][0]).toMatchObject({
      userId: "u1",
      action: "UPDATE",
      entity: "HiddenPhoto",
      entityId: PHOTO,
      changes: { hidden },
    })
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")
  })
})
