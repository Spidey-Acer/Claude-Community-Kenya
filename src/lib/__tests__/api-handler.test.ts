import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

vi.mock("@/lib/csrf", () => ({
  withCsrfProtection: vi.fn(),
}))

vi.mock("@/lib/rbac", () => ({
  checkApiPermission: vi.fn(),
}))

import { createHandler } from "@/lib/api-handler"
import { withCsrfProtection } from "@/lib/csrf"
import { checkApiPermission } from "@/lib/rbac"

const mockCsrf = vi.mocked(withCsrfProtection)
const mockPermission = vi.mocked(checkApiPermission)

const testUser = { id: "u1", name: "Test", email: "test@example.com", role: "ADMIN" as const }

function makeRequest(body?: unknown): NextRequest {
  if (body !== undefined) {
    return new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    })
  }
  return new NextRequest("http://localhost/api/test", { method: "POST" })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockCsrf.mockReturnValue(null)
  mockPermission.mockResolvedValue({ authorized: true, user: testUser })
})

describe("createHandler", () => {
  it("short-circuits on CSRF failure before checking permission", async () => {
    const csrfResponse = NextResponse.json({ error: "CSRF" }, { status: 403 })
    mockCsrf.mockReturnValue(csrfResponse)

    const handler = createHandler({
      resource: "blog",
      action: "create",
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(403)
    expect(mockPermission).not.toHaveBeenCalled()
  })

  it("returns permission failure response", async () => {
    const forbiddenResponse = NextResponse.json({ error: "Forbidden" }, { status: 403 })
    mockPermission.mockResolvedValue({ authorized: false, response: forbiddenResponse })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(403)
  })

  it("skips CSRF when csrf: false", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "view",
      csrf: false,
      handler: async () => NextResponse.json({ ok: true }),
    })

    await handler(makeRequest())
    expect(mockCsrf).not.toHaveBeenCalled()
  })

  it("returns 400 on invalid JSON body when schema is provided", async () => {
    const schema = z.object({ title: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async () => NextResponse.json({ ok: true }),
    })

    const req = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: "not json",
      headers: { "content-type": "application/json" },
    })

    const res = await handler(req)
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("Invalid request body")
  })

  it("returns 400 on Zod validation failure with details", async () => {
    const schema = z.object({ title: z.string().min(3) })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async () => NextResponse.json({ ok: true }),
    })

    const res = await handler(makeRequest({ title: "" }))
    expect(res.status).toBe(400)
    const data = await res.json()
    expect(data.error).toBe("Validation failed")
    expect(data.details).toBeDefined()
  })

  it("does not read body when no schema is provided", async () => {
    const handler = createHandler({
      resource: "blog",
      action: "delete",
      handler: async ({ user }) => {
        expect(user.id).toBe("u1")
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest())
    expect(res.status).toBe(200)
  })

  it("passes user, params, and validated body to handler", async () => {
    const schema = z.object({ title: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "edit",
      schema,
      handler: async ({ user, params, body }) => {
        expect(user).toEqual(testUser)
        expect(params).toEqual({ id: "123" })
        expect(body).toEqual({ title: "Hello" })
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest({ title: "Hello" }), {
      params: Promise.resolve({ id: "123" }),
    })
    expect(res.status).toBe(200)
  })

  it("works with no params", async () => {
    const schema = z.object({ name: z.string() })

    const handler = createHandler({
      resource: "blog",
      action: "create",
      schema,
      handler: async ({ body }) => {
        expect(body).toEqual({ name: "test" })
        return NextResponse.json({ ok: true })
      },
    })

    const res = await handler(makeRequest({ name: "test" }))
    expect(res.status).toBe(200)
  })
})
